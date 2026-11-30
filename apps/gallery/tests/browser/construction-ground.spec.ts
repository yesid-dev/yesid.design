import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoHorizontalOverflow, expectTapTargets } from '@yesid/config/playwright';
import { firstPaintedRow } from './construction-ground-pixels';

const groundFloor = (page: Page) => page.locator('[data-slot="construction-ground-floor"]');
const groundProps = (page: Page) => page.locator('[data-slot="construction-props"]');
const footer = (page: Page) => page.getByTestId('footer');

const floorHeight = (page: Page) =>
	groundFloor(page).evaluate((el) => Math.round(el.getBoundingClientRect().height));

const footerTop = (page: Page) =>
	footer(page).evaluate((el) => el.getBoundingClientRect().top);

const progress = (page: Page) =>
	groundFloor(page).evaluate((el) => Number(el.style.getPropertyValue('--ground-progress')));

const revealRange = (page: Page) =>
	groundFloor(page).evaluate((el) => {
		const vh = document.documentElement.clientHeight;
		const floorRect = el.getBoundingClientRect();
		const stage = el.querySelector('[data-slot="construction-ground-stage"]')!;
		const fullHeight = stage.getBoundingClientRect().height;
		const groundTopDoc = floorRect.top + window.scrollY;
		const fullScrollBottom = document.documentElement.scrollHeight + Math.max(0, fullHeight - floorRect.height);
		const remaining = fullScrollBottom - groundTopDoc - vh * 0.05;
		const range = Math.min(vh * 0.25, Math.max(48, remaining));
		const startY = groundTopDoc - vh * 0.95;
		return { vh, groundTopDoc, fullScrollBottom, remaining, range, startY };
	});

const scrollToRevealShare = async (page: Page, share: number) => {
	await groundFloor(page).evaluate(async (el, share) => {
		const vh = document.documentElement.clientHeight;
		const floorRect = el.getBoundingClientRect();
		const stage = el.querySelector('[data-slot="construction-ground-stage"]')!;
		const fullHeight = stage.getBoundingClientRect().height;
		const groundTopDoc = floorRect.top + window.scrollY;
		const fullScrollBottom = document.documentElement.scrollHeight + Math.max(0, fullHeight - floorRect.height);
		const remaining = fullScrollBottom - groundTopDoc - vh * 0.05;
		const range = Math.min(vh * 0.25, Math.max(48, remaining));
		const startY = groundTopDoc - vh * 0.95;
		const target = Math.max(0, Math.ceil(startY + range * share));
		// Growing the ground expands scrollHeight; two scroll passes let a direct jump reach target if needed.
		window.scrollTo(0, Math.min(document.documentElement.scrollHeight - vh, target));
		await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
		if (window.scrollY < target) {
			window.scrollTo(0, Math.min(document.documentElement.scrollHeight - vh, target));
			await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
		}
	}, share);
};

async function openFixture(page: Page, variant: 'en' | 'fr' | 'spread') {
	if (page.url() !== 'about:blank') await page.goto('about:blank');
	await page.goto(`/construction-ground/${variant}`, { waitUntil: 'load' });
	await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
	await page.evaluate(async () => {
		await document.fonts.ready;
		await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
	});
}

const layoutShifts = (page: Page) =>
	page.evaluate(
		() => (window as unknown as { __groundShifts: { value: number; startTime: number; sources: string[] }[] }).__groundShifts,
	);

async function trackLayoutShifts(page: Page) {
	await page.evaluate(() => {
		const shifts: { value: number; startTime: number; sources: string[] }[] = [];
		Object.assign(window, { __groundShifts: shifts });
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries() as (PerformanceEntry & {
				value: number;
				hadRecentInput: boolean;
				sources?: { node?: Node | null }[];
			})[]) {
				if (entry.hadRecentInput) continue;
				shifts.push({
					value: entry.value,
					startTime: entry.startTime,
					sources: (entry.sources ?? []).map(({ node }) =>
						node instanceof Element ? node.outerHTML.slice(0, 100) : String(node),
					),
				});
			}
		}).observe({ type: 'layout-shift', buffered: true });
	});
}

async function wheelToFooter(page: Page) {
	await trackLayoutShifts(page);
	for (let step = 0; step < 120; step += 1) {
		const atBottom = await page.evaluate(
			() => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1,
		);
		if (atBottom) break;
		const before = await page.evaluate(() => window.scrollY);
		await page.mouse.wheel(0, 120);
		await page.waitForFunction((y) => window.scrollY !== y, before);
		await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
	}
	await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
	return layoutShifts(page);
}

for (const width of [1440, 1024, 768, 390] as const) {
	const height = width === 390 ? 844 : width === 768 ? 1024 : 900;
	const expectedHeight = width < 768 ? 100 : 240;

	for (const lang of ['en', 'fr'] as const) {
		for (const reducedMotion of ['no-preference', 'reduce'] as const) {
			test(`wheel scroll from top to footer has zero layout shifts (${width}px, ${lang}, ${reducedMotion})`, async ({ page }, info) => {
				test.skip(info.project.name !== 'desktop', 'Explicit viewport matrix runs once under desktop');
				await page.emulateMedia({ reducedMotion });
				await page.setViewportSize({ width, height });
				await openFixture(page, lang);

				// Before scrolling under no-preference, height collapses to 0 so there is zero blank gap above the footer.
				if (reducedMotion === 'reduce') {
					expect(await floorHeight(page)).toBe(expectedHeight);
					expect(await progress(page)).toBe(1);
				} else {
					expect(await floorHeight(page)).toBe(0);
					expect(await progress(page)).toBe(0);
				}

				const shifts = await wheelToFooter(page);
				const cls = shifts.reduce((sum, entry) => sum + entry.value, 0);
				await info.attach('layout-shift', {
					body: JSON.stringify({ width, lang, reducedMotion, count: shifts.length, cls, shifts }),
					contentType: 'application/json',
				});

				if (reducedMotion === 'reduce') {
					expect(shifts, `${width}px ${lang} ${reducedMotion}: ${JSON.stringify(shifts)}`).toEqual([]);
				} else {
					// Growing the ground downward pushes only the footer below it; nothing above the ground
					// or inside the GPU-translated stage may shift, and total CLS stays well under 0.1.
					const nonFooterSources = shifts.flatMap((entry) =>
						entry.sources.filter((src) => !src.startsWith('<footer')),
					);
					expect(nonFooterSources, `${width}px ${lang}: unexpected shift sources`).toEqual([]);
					expect(cls, `${width}px ${lang}: CLS`).toBeLessThan(0.1);
				}
				await expect.poll(() => progress(page)).toBe(1);
				await expect.poll(() => floorHeight(page)).toBe(expectedHeight);
				const floorBottom = await groundFloor(page).evaluate((el) => el.getBoundingClientRect().bottom);
				expect(Math.abs(floorBottom - (await footerTop(page)))).toBeLessThanOrEqual(0.5);
				await expect(page.getByTestId('ground-stationary-fixture')).toBeVisible();
				await expectNoHorizontalOverflow(page);
			});
		}
	}
}

for (const deviceScaleFactor of [1, 2]) {
	test.describe(`DPR ${deviceScaleFactor}`, () => {
		test.use({ deviceScaleFactor });

		for (const [width, height, ground] of [
			[390, 844, 100],
			[768, 1024, 240],
			[1024, 768, 240],
			[1440, 900, 240],
		] as const) {
			for (const variant of ['en', 'spread'] as const) {
				test(`the ${variant} ground rises flush from the footer top at ${width}px`, { tag: '@theme' }, async ({ page }, info) => {
					await page.emulateMedia({ reducedMotion: 'no-preference' });
					await page.setViewportSize({ width, height });
					expect(await page.evaluate(() => window.devicePixelRatio)).toBe(deviceScaleFactor);
					await openFixture(page, variant);
					await expect(page.locator('html')).toHaveAttribute('data-theme', info.project.name);

					// Confirm smooth CSS transitions are attached under no-preference before sampling exact frames.
					const groundTransition = await page
						.locator('[data-slot="construction-ground"]')
						.evaluate((el) => getComputedStyle(el).transitionProperty);
					expect(groundTransition).toContain('block-size');
					const transitionProp = await groundProps(page)
						.locator('[data-construction-prop] > svg')
						.first()
						.evaluate((el) => getComputedStyle(el).transitionProperty);
					expect(transitionProp).toContain('transform');
					expect(transitionProp).toContain('opacity');

					// Disable transitions for instant deterministic frame sampling.
					await page.addStyleTag({ content: '*{transition:none!important}' });

					const artwork = groundProps(page).locator('[data-construction-prop] > svg, [data-construction-fixture] svg');
					const artLayout = () => artwork.evaluateAll((elements) => elements.map((element) => {
						const { width, height, top, bottom } = element.getBoundingClientRect();
						return { width, height, top, bottom };
					}));
					const initial = await artLayout();
					const groundTopPos = () => groundFloor(page).evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
					const initialGroundTop = await groundTopPos();
					expect(initial).toHaveLength(variant === 'spread' ? 5 : 4);
					expect(await progress(page)).toBe(0);
					expect(await floorHeight(page)).toBe(0);

					// Before ground top crosses 95% of viewport: hidden at 0% with zero blank gap.
					await scrollToRevealShare(page, -0.05);
					expect(await progress(page)).toBe(0);
					expect(await floorHeight(page)).toBe(0);

					for (const share of [0, 0.25, 0.5, 0.75, 1]) {
						await scrollToRevealShare(page, share);
						const revealProgress = await progress(page);
						expect(revealProgress).toBeCloseTo(share, 2);
						expect(Math.abs((await floorHeight(page)) - ground * revealProgress)).toBeLessThanOrEqual(1);
						// Top edge stays rock-solid while the ground grows downward (zero scroll feedback).
						expect(await groundTopPos()).toBeCloseTo(initialGroundTop, 1);

						const floorBottom = await groundFloor(page).evaluate((el) => el.getBoundingClientRect().bottom);
						const ft = await footerTop(page);
						// Ground bottom stays flush with the top of SiteFooter at every step.
						expect(Math.abs(floorBottom - ft)).toBeLessThanOrEqual(0.5);

						const visible = await artLayout();
						for (const [i, art] of visible.entries()) {
							expect(art.width).toBeCloseTo(initial[i]!.width, 2);
							expect(art.height).toBeCloseTo(initial[i]!.height, 2);
							// Props rise straight out of the footer top (floorBottom) with zero stretching.
							expect(Math.abs(art.top - (floorBottom - art.height * revealProgress))).toBeLessThan(1.5);
						}
					}

					// First painted pixels appear directly above the footer top early in the reveal.
					await scrollToRevealShare(page, 0.15);
					const ft = await footerTop(page);
					const band = await page.evaluate((footerY) => ({
						x: 0,
						y: Math.max(0, Math.floor(window.scrollY + footerY - 24)),
						width: document.documentElement.clientWidth,
						height: 24,
					}), ft);
					expect(await firstPaintedRow(page, '[data-slot="construction-props"]', band)).not.toBeNull();

					// Full reveal stands cleanly inside the ground above the footer.
					await scrollToRevealShare(page, 1);
					expect(await progress(page)).toBe(1);
					const { top: floorTop, bottom: floorBottom } = await groundFloor(page).evaluate((el) => {
						const r = el.getBoundingClientRect();
						return { top: r.top, bottom: r.bottom };
					});
					for (const art of await artLayout()) {
						expect(art.top).toBeGreaterThanOrEqual(floorTop - 0.5);
						expect(Math.abs(art.bottom - floorBottom)).toBeLessThanOrEqual(1);
					}

					// Scrolling back to top resets progress and height cleanly back to 0.
					await page.evaluate(() => window.scrollTo(0, 0));
					await expect.poll(() => progress(page)).toBe(0);
					expect(await floorHeight(page)).toBe(0);
				});
			}
		}
	});
}

test('focus into footer, End, and PageDown each open the ground before the footer enters view', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Keyboard and focus opening check');
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.setViewportSize({ width: 1440, height: 900 });

	// 1. Focus moving into the footer opens the ground synchronously and keeps the link in view.
	await openFixture(page, 'en');
	expect(await progress(page)).toBe(0);
	expect(await floorHeight(page)).toBe(0);
	const footerLink = footer(page).getByRole('link').first();
	await footerLink.focus();
	await expect(footerLink).toBeFocused();
	await expect(groundFloor(page)).toHaveAttribute('data-opened', 'true');
	expect(await progress(page)).toBe(1);
	expect(await floorHeight(page)).toBe(240);
	await expect(footerLink).toBeInViewport({ ratio: 1 });

	// 1b. Shift+Tab from the top lands in the footer with the ground open and link in view.
	await openFixture(page, 'en');
	expect(await progress(page)).toBe(0);
	await page.keyboard.press('Shift+Tab');
	const focused = page.locator(':focus');
	await expect(focused).toHaveCount(1);
	expect(await focused.evaluate((el) => !!el.closest('[data-testid="footer"]'))).toBe(true);
	await expect(groundFloor(page)).toHaveAttribute('data-opened', 'true');
	expect(await progress(page)).toBe(1);
	expect(await floorHeight(page)).toBe(240);
	await expect(focused).toBeInViewport({ ratio: 1 });

	// 2. End key opens the ground before jumping to the bottom.
	await openFixture(page, 'en');
	expect(await progress(page)).toBe(0);
	await page.keyboard.press('End');
	await expect(groundFloor(page)).toHaveAttribute('data-opened', 'true');
	expect(await progress(page)).toBe(1);
	expect(await floorHeight(page)).toBe(240);
	await expect
		.poll(() =>
			page.evaluate(() => document.documentElement.scrollHeight - window.scrollY - window.innerHeight),
		)
		.toBeLessThanOrEqual(1);

	// 3. PageDown when within two screens opens the ground before the footer enters view.
	await openFixture(page, 'en');
	const { groundTopDoc } = await revealRange(page);
	await page.evaluate((docY) => {
		window.scrollTo(0, Math.max(0, docY - window.innerHeight * 1.5));
	}, groundTopDoc);
	await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
	expect(await footerTop(page)).toBeGreaterThan(900);
	await expect(groundFloor(page)).not.toHaveAttribute('data-opened', 'true');

	await page.keyboard.press('PageDown');
	await expect(groundFloor(page)).toHaveAttribute('data-opened', 'true');
	expect(await progress(page)).toBe(1);
	expect(await floorHeight(page)).toBe(240);
});

test('clicking a footer link while progress < 1 does not snap the ground open or drop the click', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Pointer click regression check');
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.setViewportSize({ width: 1440, height: 1400 });
	await openFixture(page, 'en');

	// At 1400px tall (range 350px), share = 0.5 puts floorHeight at 120px (< 240px) while
	// footer links sit cleanly inside the viewport (y ~ 1320 < 1400).
	await scrollToRevealShare(page, 0.5);
	await expect.poll(() => progress(page)).toBeCloseTo(0.5, 2);
	await expect.poll(() => floorHeight(page)).toBeCloseTo(120, 1);

	const firstLink = footer(page).getByRole('link').first();
	await expect(firstLink).toBeInViewport({ ratio: 1 });
	await firstLink.evaluate((el) => {
		el.addEventListener('click', (event) => {
			event.preventDefault();
			el.setAttribute('data-clicked', 'true');
		}, { once: true });
	});

	// Real pointer click at the link's center must land cleanly without openForFocus snapping height to 240px.
	const box = (await firstLink.boundingBox())!;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await expect(firstLink).toHaveAttribute('data-clicked', 'true');
	await expect(groundFloor(page)).not.toHaveAttribute('data-opened', 'true');
	expect(await floorHeight(page)).toBeCloseTo(120, 1);
});

test('narrow 320px viewport with a tall footer still reveals when jumping straight to scroll end', async ({ page }, info) => {
	test.skip(info.project.name !== 'phone', 'Narrow tall-footer jump regression check');
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.setViewportSize({ width: 320, height: 568 });
	await openFixture(page, 'en');

	// Make the footer taller than 1.5 * viewportHeight so jumping to scrollHeight skips past IO rootMargin.
	await footer(page).evaluate((el) => {
		(el as HTMLElement).style.minHeight = '1400px';
	});
	await page.evaluate(() => window.scrollTo(0, 0));
	await expect.poll(() => progress(page)).toBe(0);

	// Instant programmatic jump straight to the bottom skips completely over ConstructionGround.
	await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
	await expect.poll(() => progress(page)).toBe(1);
	await expect.poll(() => floorHeight(page)).toBe(100);

	// Jumping straight back to the top resets progress back to 0 cleanly.
	await page.evaluate(() => window.scrollTo(0, 0));
	await expect.poll(() => progress(page)).toBe(0);
	await expect.poll(() => floorHeight(page)).toBe(0);
});

test('reduced motion holds full height in place and never slides', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Reduced motion check');
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.setViewportSize({ width: 1440, height: 900 });
	await openFixture(page, 'en');

	expect(await floorHeight(page)).toBe(240);
	expect(await progress(page)).toBe(1);
	const initialFooterY = await footer(page).evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
	await scrollToRevealShare(page, 0.5);
	expect(await progress(page)).toBe(1);
	expect(await floorHeight(page)).toBe(240);
	const propTransform = await groundProps(page)
		.locator('[data-construction-prop] > svg')
		.first()
		.evaluate((el) => getComputedStyle(el).transform);
	expect(propTransform).toBe('none');
	const afterFooterY = await footer(page).evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
	expect(afterFooterY).toBe(initialFooterY);
});

test('no-JS renders full height with props visible', async ({ browser, baseURL }, info) => {
	test.skip(info.project.name === 'tablet', 'No-JS check at 390 and 1440');
	const isPhone = info.project.name === 'phone';
	const context = await browser.newContext({
		baseURL,
		javaScriptEnabled: false,
		viewport: isPhone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
	});
	try {
		const page = await context.newPage();
		await page.goto('/construction-ground/en');
		await expect(groundProps(page)).toHaveAttribute('data-state', 'static');
		expect(await floorHeight(page)).toBe(isPhone ? 100 : 240);
		for (const art of await groundProps(page).locator('[data-construction-prop] > svg').all()) {
			await expect(art).toBeVisible();
		}
		await expect(page.getByTestId('ground-stationary-fixture').locator('svg')).toBeVisible();
	} finally {
		await context.close();
	}
});

test.describe('construction-ground accessibility in light and dark themes', { tag: '@theme' }, () => {
	for (const lang of ['en', 'fr'] as const) {
		for (const width of [390, 1440] as const) {
			test(`/construction-ground/${lang} is axe clean at ${width}px`, async ({ page }, info) => {
				await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
				await openFixture(page, lang);
				await expect(page.locator('html')).toHaveAttribute('data-theme', info.project.name);
				await expectAccessible(page);
				await expectNoHorizontalOverflow(page);
				await expectTapTargets(page);
			});
		}
	}
});
