import { expect, test, type Page } from '@playwright/test';
import { openRoute, overlaps, type Box } from './gallery.js';

test.beforeEach(({}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'tests set their own viewports');
});

const VIEWPORT = 844;
const PILLS = '.surface-rail-pill, .toc-pill';

/** Visible pills from the bottom of the screen up. */
async function dock(page: Page): Promise<Array<Box & { contents: boolean }>> {
	const pills = await page.locator(PILLS).evaluateAll((nodes) => nodes
		.filter((node) => node.checkVisibility({ checkVisibilityCSS: true }))
		.map((node) => {
			const { x, y, width, height } = node.getBoundingClientRect();
			return { x, y, width, height, contents: node.classList.contains('toc-pill') };
		}));
	return pills.sort((a, b) => b.y - a.y);
}

async function open(page: Page, pills: string, width: number, textSize: number): Promise<void> {
	await openRoute(page, `/bottom-dock/${pills}`, { width, height: VIEWPORT });
	await page.addStyleTag({ content: `html { font-size: ${textSize}% }` });
	await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
}

const SETS = [['contents', 1], ['rail', 1], ['rails', 2], ['contents-rail', 2], ['contents-rails', 3], ['contents-hidden-rail', 1]] as const;

for (const textSize of [100, 200]) {
	for (const width of [320, 390, 768]) {
		test(`pills never overlap at ${width}px and ${textSize}% text`, async ({ page }) => {
			for (const [pills, count] of SETS) {
				await open(page, pills, width, textSize);
				const boxes = await dock(page);
				expect(boxes, pills).toHaveLength(count);
				expect(boxes[0]!.y + boxes[0]!.height, `${pills}: inset`).toBeCloseTo(VIEWPORT - 20, 0);
				for (const [index, box] of boxes.entries()) {
					expect(box.contents, `${pills}: the contents pill is on top`).toBe(pills.startsWith('contents') && index === count - 1);
					expect(box.x >= 0 && box.x + box.width <= width, `${pills}: inside the screen`).toBe(true);
					const above = boxes[index + 1];
					if (!above) continue;
					expect(overlaps(box, above), pills).toBe(false);
					expect(box.y - (above.y + above.height), `${pills}: gap`).toBeGreaterThanOrEqual(7.5);
				}
			}
		});
	}

	test(`focus lands clear of every pill at ${textSize}% text`, async ({ page }) => {
		for (const [pills] of SETS) {
			await open(page, pills, 390, textSize);
			const top = (await dock(page)).at(-1)!.y;
			const clearance = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom));
			expect(clearance, `${pills}: clears the pills`).toBeGreaterThan(VIEWPORT - top);
			expect(clearance, `${pills}: leaves no room for a pill that is not there`).toBeLessThanOrEqual(VIEWPORT - top + 32 * textSize / 100);
			// Behind the pills but on screen: the browser scrolls only as far as the clearance asks.
			const link = page.locator('[data-fixture="prose-link"]').nth(8);
			await link.evaluate((node, y) => scrollTo(0, scrollY + node.getBoundingClientRect().top - y), VIEWPORT - 60);
			await link.evaluate((node: HTMLElement) => node.focus());
			const box = (await link.boundingBox())!;
			expect(box.y + box.height, pills).toBeLessThanOrEqual(top);
		}
	});
}

test('the room follows a contents pill that arrives or leaves later', async ({ page }) => {
	await open(page, 'contents-rails', 390, 100);
	const clearance = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom));
	expect(await clearance()).toBe(184);
	await page.locator('[data-testid="toc-pill"]').evaluate((node) => node.classList.remove('toc-pill-container'));
	expect(await clearance()).toBe(132);
});

test('a rail without a pill lifts nothing, and its open sheet covers the contents pill', async ({ page }) => {
	await open(page, 'contents-hidden-rail', 390, 100);
	const contents = page.locator('.toc-pill');
	await expect(page.locator('.section-header').first()).toHaveCSS('scroll-margin-bottom', '80px');
	await page.getByRole('button', { name: 'Open filters' }).click();
	await expect(page.locator('[data-slot="surface-rail-mobile"]')).toHaveAttribute('data-open', 'true');
	await expect(contents).toBeHidden();
	await page.keyboard.press('Escape');
	await expect(contents).toBeVisible();
});

test('a page lifts a rail above its own bottom bar, and reads the room for one or two pills', async ({ page }) => {
	await open(page, 'contents-hidden-rail', 390, 100);
	const carrier = page.locator('[data-slot="surface-rail-mobile"]');
	const before = await carrier.evaluate((node) => parseFloat(getComputedStyle(node).bottom));
	await page.addStyleTag({ content: `[data-slot='surface-rail-mobile'] { --surface-rail-stack-offset: 30px }
		main { padding-top: var(--floating-pill-clearance); padding-bottom: var(--floating-pill-stack-clearance) }` });
	expect(await carrier.evaluate((node) => parseFloat(getComputedStyle(node).bottom))).toBe(before + 30);
	await expect(page.locator('main')).toHaveCSS('padding-top', '80px');
	await expect(page.locator('main')).toHaveCSS('padding-bottom', '132px');
});

test('a scroller inside the frame keeps the count of the pills outside it', async ({ page }) => {
	await open(page, 'contents-rail', 390, 100);
	await page.locator('main').evaluate((node) => node.classList.add('chrome-clearance'));
	const [rail, contents] = await dock(page);
	expect(contents!.y + contents!.height).toBeLessThan(rail!.y);
	await expect(page.locator('main')).toHaveCSS('scroll-padding-bottom', '132px');
	await expect(page.locator('.section-header').first()).toHaveCSS('scroll-margin-bottom', '132px');
});

test('the first paint before hydration already stacks the pills', async ({ browser, baseURL }) => {
	const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: VIEWPORT } });
	try {
		const page = await context.newPage();
		await page.goto(`${baseURL}/bottom-dock/contents-rails`);
		const boxes = await dock(page);
		expect(boxes).toHaveLength(3);
		expect(boxes.slice(1).every((box, index) => box.y + box.height < boxes[index]!.y)).toBe(true);
	} finally {
		await context.close();
	}
});

test('the desktop layout shows no pill', async ({ page }) => {
	await openRoute(page, '/bottom-dock/contents-rails', { width: 1440, height: 900 });
	expect(await dock(page)).toEqual([]);
});
