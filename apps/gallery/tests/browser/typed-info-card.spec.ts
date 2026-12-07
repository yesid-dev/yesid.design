import { expect, test, type Locator } from '@playwright/test';
import { openRoute } from './gallery.js';

async function headerLayout(card: Locator) {
	return card.evaluate((element) => {
		const header = element.querySelector('header')!.getBoundingClientRect();
		const heading = element.querySelector('h3')!.getBoundingClientRect();
		const meta = element.querySelector('[data-slot="typed-info-meta"]')?.getBoundingClientRect();
		return {
			headingStart: heading.left - header.left,
			headingEnd: header.right - heading.right,
			metaEnd: meta ? header.right - meta.right : null,
		};
	});
}

test.describe('TypedInfoCard header', () => {
	test('a plain heading without meta starts at the inline start', async ({ page }) => {
		await openRoute(page, '/typed-info-card');
		const layout = await headerLayout(page.locator('.plain-alone'));
		expect(Math.abs(layout.headingStart)).toBeLessThanOrEqual(0.5);
		expect(layout.headingEnd).toBeGreaterThan(0);
	});

	test('a plain heading with meta keeps the heading at the start and the meta at the end', async ({ page }) => {
		await openRoute(page, '/typed-info-card');
		const layout = await headerLayout(page.locator('.plain-meta'));
		expect(Math.abs(layout.headingStart)).toBeLessThanOrEqual(0.5);
		expect(Math.abs(layout.metaEnd!)).toBeLessThanOrEqual(0.5);
	});

	test('a card badge keeps its place at the inline end', async ({ page }) => {
		await openRoute(page, '/typed-info-card');
		for (const card of ['.card-alone', '.card-meta']) {
			const layout = await headerLayout(page.locator(card));
			expect(Math.abs(layout.headingEnd)).toBeLessThanOrEqual(0.5);
		}
	});
});
