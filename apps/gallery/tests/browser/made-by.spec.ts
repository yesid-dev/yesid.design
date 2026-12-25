import { expectAccessible } from '@yesid/config/playwright';
import { expect, test } from '@playwright/test';

const LINES = [
	['en', 'Made by yesid.dev', 'yesid.dev (opens in a new tab)'],
	['fr', 'Fait par yesid.dev', 'yesid.dev (s’ouvre dans un nouvel onglet)'],
] as const;

for (const [lang, words, name] of LINES) {
	test(`${lang}: the credit sits under the product's name and fits from 320 to 1920px @theme`, async ({ page }) => {
		await page.goto(`/made-by/${lang}`);
		await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
		await page.evaluate(() => document.fonts.ready);
		const footer = page.getByRole('contentinfo');
		const line = footer.locator('[data-slot="made-by"]');
		const link = line.getByRole('link', { name, exact: true });
		await expect(line).toHaveText(words);
		await expect(line).toHaveCSS('font-size', '16px');
		await expect(link).toHaveAttribute('rel', 'noopener');
		await expect(link).toHaveCSS('text-decoration-line', 'underline');
		for (const [width, text] of [[320, 100], [320, 200], [390, 100], [390, 200], [768, 100], [1440, 100], [1920, 100]] as const) {
			await page.setViewportSize({ width, height: 900 });
			await page.evaluate((text) => { document.documentElement.style.fontSize = `${text}%`; }, text);
			const where = `${width}px at ${text}%`;
			const product = (await footer.getByRole('link', { name: 'Product', exact: true }).boundingBox())!;
			const credit = (await line.boundingBox())!;
			const target = (await link.boundingBox())!;
			expect(credit.y, `under the name, ${where}`).toBeGreaterThanOrEqual(product.y + product.height - 1);
			expect(credit.x, `aligned with the name, ${where}`).toBeCloseTo(product.x, 0);
			expect(target.x + target.width, `inside the page, ${where}`).toBeLessThanOrEqual(width);
			expect(target.height, `touch height, ${where}`).toBeGreaterThanOrEqual(44);
			expect(target.width, `touch width, ${where}`).toBeGreaterThanOrEqual(44);
			expect(await page.evaluate(() => document.documentElement.scrollWidth), where).toBeLessThanOrEqual(width);
		}
		await expectAccessible(page);
	});
}

test('the credit link shows its focus ring from the keyboard', async ({ page }) => {
	await page.goto('/made-by/en');
	const footer = page.getByRole('contentinfo');
	await footer.getByRole('link', { name: 'Product', exact: true }).focus();
	await page.keyboard.press('Tab');
	const link = footer.locator('[data-slot="made-by"]').getByRole('link');
	await expect(link).toBeFocused();
	await expect(link).toHaveCSS('outline-style', 'solid');
	await expect(link).toHaveCSS('outline-width', '2px');
});

test('a footer without the line shows no credit', async ({ page }) => {
	await page.goto('/product-brand/en');
	await expect(page.getByRole('contentinfo')).toBeVisible();
	await expect(page.locator('[data-slot="made-by"]')).toHaveCount(0);
});
