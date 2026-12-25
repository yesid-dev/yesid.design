import { expect, test, type Locator } from '@playwright/test';
import { settle, stopParserInside, streamingProxy, watchBox } from './streaming.js';

test.beforeEach(({}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'tests set their own viewports');
});

const visibility = (part: Locator) => part.evaluate((element) => getComputedStyle(element).visibility);

const bar = '[data-slot="action-bar"]';
const header = '[data-slot="article-header"]';
const pill = '[data-testid="nav-pill"]';
const footer = '[data-slot="footer"]';
const frame = '[data-slot="app-frame"]';

for (const width of [390, 1280]) {
	for (const { name, selector, start } of [
		{ name: 'with even rows', selector: bar, start: 'data-slot="action-bar"' },
		{ name: 'at the end of a row', selector: `.justify-end > ${bar}`, start: 'data-layout="wrap"' },
	])
		test(`an action bar ${name} never moves a button, wherever the parser stops, at ${width}px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await watchBox(page, selector);
			const target = page.locator(selector).first();
			const stops = await stopParserInside(page, { path: '/action-bar', start }, async () => {
				expect(await visibility(target)).toBe('hidden');
			});
			expect(stops).toBeGreaterThan(12);
			expect((await settle(page, selector)).shifts).toEqual([]);
			await expect(target.getByRole('button', { name: 'Print' })).toBeVisible();
		});

	for (const { name, id } of [
		{ name: 'an expressive header with controls', id: 'case-brain-word' },
		{ name: 'an expressive header with actions and controls', id: 'case-case-study-expressive' },
		{ name: 'a reading header with actions and controls', id: 'case-case-study' },
	])
		test(`${name} paints its title at once and never moves the rest, wherever the parser stops, at ${width}px`, async ({ page }) => {
			// Tall enough for every header on the page: a layout shift counts only inside the viewport.
			await page.setViewportSize({ width, height: 9_000 });
			const section = `[data-testid="${id}"]`;
			const held = `${section} [data-until-parsed-part]`;
			await watchBox(page, held);
			const title = page.locator(`${section} h1`);
			const acts = page.locator(`${section} [data-slot="article-header-acts"]`);
			let stopsInActs = 0;
			const stops = await stopParserInside(page, { path: '/article-header', start: `data-testid="${id}"` }, async () => {
				if (!(await acts.count())) return;
				stopsInActs += 1;
				await expect(title).toBeVisible();
				expect(await visibility(acts)).toBe('hidden');
			});
			expect(stops).toBeGreaterThan(12);
			expect(stopsInActs, 'the parser stopped inside the last row').toBeGreaterThan(0);
			const { settled, shifts } = await settle(page, held);
			expect(settled.y + settled.height, 'the header is inside the viewport').toBeLessThan(9_000);
			expect(shifts).toEqual([]);
			await expect(page.locator(section).getByRole('button', { name: 'Collapse all' })).toBeVisible();
		});
}

/** Each response is cut inside `holder`, before its marker. `waits` is what the marker holds back. */
const cuts = [
	{ name: 'an action bar', path: '/action-bar', holder: bar, waits: bar, arrived: `${bar} button`, from: 'data-slot="action-bar"', cutAt: 'Download' },
	{ name: 'an article header', path: '/article-header', holder: header, waits: `${header} .header__acts`, arrived: `${header} .header__meta`, from: 'data-slot="article-header"', cutAt: 'Collapse all' },
	{ name: 'a header pill', path: '/site-header', holder: pill, waits: pill, arrived: `${pill} a`, from: 'data-testid="nav-pill"', cutAt: 'class="menu-toggle' },
	{ name: 'a footer', path: '/footer-first-paint', holder: footer, waits: footer, arrived: `${footer} nav a`, from: 'data-slot="footer"', cutAt: 'data-parsed-end' },
	{ name: 'an app frame', path: '/app-frame/short-page', holder: frame, waits: footer, arrived: `${footer} nav a`, from: '</footer>', cutAt: 'data-parsed-end' },
];

/** Move the hold on `part` to `ms` after it started. */
const moveHold = (part: Locator, ms: number) => part.evaluate((element, time) => {
	const holds = element.getAnimations().filter((animation) => (animation as CSSAnimation).animationName === 'until-parsed');
	for (const hold of holds) hold.currentTime = time;
	return holds.length;
}, ms);

for (const { name, path, holder, waits, arrived, from, cutAt } of cuts)
	test(`${name} shows what arrived 3s after it began when the response is cut inside it`, async ({ page, baseURL }) => {
		const proxy = await streamingProxy(baseURL!, path, (html) => {
			const stop = html.indexOf(cutAt, html.indexOf(from) + from.length);
			// Before the text itself, or before the tag that has the attribute.
			return Math.max(html.lastIndexOf('<', stop), html.lastIndexOf('>', stop - 1) + 1);
		}, { cut: true });
		try {
			const dropped = page.waitForEvent('requestfailed', (request) => request.isNavigationRequest());
			await page.goto(proxy.url, { waitUntil: 'commit' });
			await dropped;
			const waiting = page.locator(waits).first();
			await expect(page.locator(arrived).first()).toBeAttached();
			await expect(page.locator(holder).first().locator('> [data-parsed-end]'), 'the marker never arrived').toHaveCount(0);

			expect(await visibility(waiting)).toBe('hidden');
			await page.emulateMedia({ media: 'print' });
			expect(await visibility(waiting), 'on paper').toBe('visible');
			await page.emulateMedia({ media: 'screen' });

			expect(await moveHold(waiting, 2_999)).toBe(1);
			expect(await visibility(waiting)).toBe('hidden');
			await moveHold(waiting, 3_000);
			expect(await visibility(waiting)).toBe('visible');
			await expect(waiting).toBeVisible();
		} finally {
			await proxy.close();
		}
	});

test('nothing waits on a complete page without JavaScript', async ({ browser, baseURL }) => {
	const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
	try {
		const page = await context.newPage();
		for (const { path, holder, waits, arrived } of cuts) {
			await page.goto(path);
			await expect(page.locator(holder).first().locator('> [data-parsed-end]')).toHaveCount(1);
			expect(await visibility(page.locator(waits).first())).toBe('visible');
			await expect(page.locator(arrived).first()).toBeVisible();
		}
	} finally {
		await context.close();
	}
});
