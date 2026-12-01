import { expect, test } from '@playwright/test';
import { GALLERY_THEMES, openGallery } from './gallery.js';

test.beforeEach(({}, testInfo) => {
	test.skip(testInfo.project.name === 'tablet', 'phone (<640px) and desktop cover both layout modes');
});

for (const theme of GALLERY_THEMES) {
	test(`ActionBar and CopyButton keep 44px targets and zero-width-jump confirmation (${theme})`, async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(navigator, 'clipboard', {
				configurable: true,
				value: { writeText: async () => undefined },
			});
		});
		await openGallery(page, theme);

		const card = page.locator('[data-gallery-family="brand:ActionBar"]');
		const bar = card.getByRole('group', { name: 'Sample record actions' });
		const copyTrigger = bar.locator('[data-slot="copy-button"] [data-slot="action-button"]');
		const downloadLink = bar.getByRole('link', { name: 'Download' });
		const citeButton = bar.getByRole('button', { name: 'Cite' });
		const printButton = bar.getByRole('button', { name: 'Print' });
		await bar.scrollIntoViewIfNeeded();

		const beforeCopy = (await copyTrigger.boundingBox())!;
		const beforeDownload = (await downloadLink.boundingBox())!;
		const citeBox = (await citeButton.boundingBox())!;
		const printBox = (await printButton.boundingBox())!;
		expect(beforeCopy.height).toBeGreaterThanOrEqual(44);
		expect(beforeDownload.height).toBeGreaterThanOrEqual(44);

		// On narrow phones (< 640px), even-mobile balances wrapped Row 1 buttons to match Row 2.
		if ((page.viewportSize()?.width ?? 1280) < 640) {
			expect(Math.abs(beforeCopy.width - citeBox.width)).toBeLessThanOrEqual(2);
			expect(Math.abs(beforeDownload.width - printBox.width)).toBeLessThanOrEqual(2);
		}

		await copyTrigger.click();
		await expect(copyTrigger).toHaveAttribute('data-tone', 'confirmed');
		await expect(bar.locator('[data-slot="copy-button"] [role="status"]')).toHaveText('Link copied.');

		// Neighboring actions must not shift horizontally when Copy link flips to Copied.
		const duringCopy = (await copyTrigger.boundingBox())!;
		const duringDownload = (await downloadLink.boundingBox())!;
		expect(Math.abs(duringCopy.width - beforeCopy.width)).toBeLessThanOrEqual(0.5);
		expect(Math.abs(duringDownload.x - beforeDownload.x)).toBeLessThanOrEqual(0.5);
	});
}
