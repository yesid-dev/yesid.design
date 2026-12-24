import { expect, test, type Page } from '@playwright/test';

test.beforeEach(({}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'sweeps all Gallery routes across both motion settings');
});

// Cover every Gallery route, including indirect callers through page frames.
const routes = [
	'/', '/error-page', '/station-tabs', '/site-header', '/site-header-compact',
	'/detail-frame', '/data-page', '/button-focus', '/sections', '/sections/late',
	'/sections/next', '/sections/single', '/navigation-lifecycle-fixture',
	'/density', '/listing-frame', '/masthead', '/error-page/small-after.no-label.no-tape.en',
	'/product-brand', '/site-header-pill/es', '/loading-states',
];

function unexpected(page: Page, afterRest: boolean) {
	return page.evaluate((settled) => {
		return document.getAnimations().flatMap((animation) => {
			const effect = animation.effect;
			const target = effect instanceof KeyframeEffect ? effect.target : null;
			const infinite = effect?.getTiming().iterations === Infinity;
			const statusLamp = target instanceof Element &&
				target.matches('[data-slot="status-dot"], .led-pulse');
			if (!infinite && !statusLamp && (!settled || animation.playState !== 'running')) return [];
			return [{
				name: animation instanceof CSSAnimation ? animation.animationName : animation.id,
				target: target instanceof Element ? target.outerHTML.slice(0, 200) : null,
				state: animation.playState,
			}];
		});
	}, afterRest);
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
	test.describe(reducedMotion, () => {
		test.use({ contextOptions: { reducedMotion } });
		// Every route loads in its own page of one context, so all of them share one six-second rest.
		test('decoration settles on every Gallery route', async ({ context }) => {
			const pages = await Promise.all(routes.map(async (route) => {
				const page = await context.newPage();
				const response = await page.goto(route);
				expect(response?.ok(), `${route} must load successfully`).toBe(true);
				await page.evaluate(() => document.fonts.ready);
				await expect(page.locator('body'), route).toBeVisible();
				expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), route)
					.toBe(reducedMotion === 'reduce');
				expect.soft(await unexpected(page, false), `${route}: no infinite decoration or pulsing lamps after load`)
					.toEqual([]);
				return { route, page };
			}));
			await pages[0]!.page.waitForTimeout(6000);
			for (const { route, page } of pages) {
				expect.soft(await unexpected(page, true), `${route}: no decoration running after six seconds`).toEqual([]);
			}

			const home = pages.find(({ route }) => route === '/')!.page;
			const loading = home.locator('[data-gallery-state="loading"]');
			await expect(loading).toHaveAttribute('aria-busy', 'true');
			const animations = () => loading.evaluate((region) => region.getAnimations({ subtree: true }).length);
			expect(await animations(), 'a busy skeleton rests after its pulses').toBe(0);
			await loading.evaluate((region) => region.setAttribute('aria-busy', 'false'));
			expect(await animations()).toBe(0);
			await loading.evaluate((region) => region.setAttribute('aria-busy', 'true'));
			if (reducedMotion === 'reduce') expect(await animations()).toBe(0);
			else expect(await animations(), 'new loading work pulses again').toBeGreaterThan(0);
		});
	});
}
