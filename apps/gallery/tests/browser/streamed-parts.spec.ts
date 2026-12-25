import { expect, test, type Page } from '@playwright/test';
import { settle, stopParserInside, streamingProxy, watchBox } from './streaming.js';

test.beforeEach(({}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'tests set their own viewports');
});

const visibility = (page: Page, selector: string) =>
	page.locator(selector).first().evaluate((element) => getComputedStyle(element).visibility);

const bar = '[data-slot="action-bar"]';
const barParts = { path: '/action-bar', start: 'data-slot="action-bar"', end: 'class="action-bar-end' };
const header = '[data-slot="article-header"]';
const headerParts = { path: '/article-header', start: 'data-slot="article-header"', end: 'class="article-header-end' };
const title = `${header} h1`;
const acts = `${header} .header__acts`;
/** What the header holds back. Its title paints as it arrives. */
const held = ['.header__decoration-layer', '.header__cat-line', '.header__meta', '.header__acts']
	.map((part) => `${header} ${part}`).join(', ');

for (const width of [390, 1280]) {
	for (const { name, selector, start } of [
		{ name: 'with even rows', selector: bar, start: barParts.start },
		{ name: 'at the end of a row', selector: `.justify-end > ${bar}`, start: 'data-layout="wrap"' },
	])
		test(`an action bar ${name} never moves a button, wherever the parser stops, at ${width}px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await watchBox(page, selector);
			const stops = await stopParserInside(page, { ...barParts, start }, async () => {
				expect(await visibility(page, selector)).toBe('hidden');
			});
			expect(stops).toBeGreaterThan(12);
			expect((await settle(page, selector)).shifts).toEqual([]);
			await expect(page.locator(selector).getByRole('button', { name: 'Print' }).first()).toBeVisible();
		});

	test(`an article header paints its title at once and never moves the rest, wherever the parser stops, at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await watchBox(page, held);
		let stopsInActs = 0;
		const stops = await stopParserInside(page, headerParts, async () => {
			if (!(await page.locator(acts).count())) return;
			stopsInActs += 1;
			await expect(page.locator(title).first()).toBeVisible();
			expect(await visibility(page, acts)).toBe('hidden');
		});
		expect(stops).toBeGreaterThan(12);
		expect(stopsInActs, 'the parser stopped inside the last row').toBeGreaterThan(0);
		expect((await settle(page, held)).shifts).toEqual([]);
		await expect(page.locator(header).first().getByRole('button', { name: 'Collapse all' })).toBeVisible();
	});
}

/** Cut the response right before the second button's label, or the header control's text. */
const inBar = (html: string) => html.indexOf('Download', html.indexOf(barParts.start));
const inHeader = (html: string) => html.indexOf('Collapse all', html.indexOf(headerParts.start));

for (const { name, path, splitAt, selector, arrived } of [
	{ name: 'an action bar', path: '/action-bar', splitAt: inBar, selector: bar, arrived: `${bar} [data-slot="copy-button"] button` },
	{ name: 'an article header', path: '/article-header', splitAt: inHeader, selector: acts, arrived: `${header} .header__meta` },
])
	test(`${name} shows what arrived when the response is cut inside it`, async ({ page, baseURL }) => {
		const proxy = await streamingProxy(baseURL!, path, splitAt, { cut: true });
		try {
			await page.goto(proxy.url, { waitUntil: 'commit' });
			await expect(page.locator(selector).first()).toBeAttached();
			expect(await visibility(page, selector)).toBe('hidden');
			await page.emulateMedia({ media: 'print' });
			expect(await visibility(page, selector), 'on paper').toBe('visible');
			await page.emulateMedia({ media: 'screen' });
			await expect(page.locator(arrived).first()).toBeVisible();
			expect(await visibility(page, selector)).toBe('visible');
			expect(await page.locator('[class*="-end"][hidden]').evaluateAll((ends) => ends.map((end) => end.className).filter((name) => /action-bar-end|article-header-end/.test(name)))).toEqual([]);
		} finally {
			await proxy.close();
		}
	});

test('the action bar and the article header are visible without JavaScript', async ({ browser, baseURL }) => {
	const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
	try {
		const page = await context.newPage();
		await page.goto('/action-bar');
		await expect(page.locator(bar).first().getByRole('button', { name: 'Print' })).toBeVisible();
		await page.goto('/article-header');
		await expect(page.locator(header).first().getByRole('button', { name: 'Collapse all' })).toBeVisible();
	} finally {
		await context.close();
	}
});
