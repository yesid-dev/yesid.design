import { expect, test, type Page } from '@playwright/test';

// Headless Chromium hides scrollbars by default.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

for (const nested of [false, true]) {
	test(`the Controls pill follows the ${nested ? 'nested' : 'document'} scroll content centre`, async ({ page }, testInfo) => {
		test.skip(testInfo.project.name !== 'desktop', 'One run at a compact width');
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/app-frame/controls-rail');
		await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
		if (nested) await page.getByRole('button', { name: 'Full viewport' }).click();
		const pill = page.getByRole('button', { name: /Open controls/ });
		const measure = () => pill.evaluate((button, nested) => {
			const scroller = nested ? document.getElementById('main')! : document.documentElement;
			const frame = scroller.getBoundingClientRect();
			const rect = button.getBoundingClientRect();
			const left = frame.left + scroller.clientLeft;
			const right = left + scroller.clientWidth;
			return {
				offset: (rect.left + rect.right - left - right) / 2,
				gutter: (nested ? frame.width : innerWidth) - scroller.clientWidth,
				left: rect.left - left,
				right: right - rect.right,
			};
		}, nested);
		const scrollbar = await page.addStyleTag({
			content: `
				* { scrollbar-width: auto !important; scrollbar-color: auto !important; }
				::-webkit-scrollbar { width: 15px !important; }
			`,
		});

		async function check(gutter: number) {
			await expect.poll(async () => (await measure()).gutter).toBe(gutter);
			await expect.poll(async () => Math.abs((await measure()).offset)).toBeLessThanOrEqual(1);
			const { left, right } = await measure();
			expect(left).toBeGreaterThanOrEqual(0);
			expect(right).toBeGreaterThanOrEqual(0);
		}
		await check(15);

		await scrollbar.evaluate((style) => { style.textContent = '* { scrollbar-width: none !important; }'; });
		await check(0);
	});
}

async function openLongReport(page: Page) {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/app-frame/rail-motion');
	await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
	await page.evaluate(() => document.fonts.ready);
}

for (const [width, height] of [[1280, 720], [1366, 768]] as const) {
	test(`desktop rail cues remaining content and keeps keyboard focus visible at ${width}×${height}`, { tag: '@theme' }, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('/app-frame/rail-motion');
		await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
		const rail = page.getByRole('complementary', { name: 'Controls', exact: true });
		const remaining = () => rail.evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop);
		const opacity = () => rail.evaluate((element) => getComputedStyle(element, '::after').opacity);
		await expect.poll(remaining).toBeGreaterThan(0);
		await expect.poll(opacity).toBe('1');
		const cue = await rail.evaluate((element) => {
			const { animationName, backgroundImage, transitionDuration } = getComputedStyle(element, '::after');
			return { animationName, backgroundImage, transitionDuration };
		});
		expect(cue.backgroundImage).toContain('radial-gradient');
		expect(cue.animationName).toBe('none');
		expect(cue.transitionDuration).toBe('0s');
		await rail.getByRole('textbox', { name: 'Report name' }).focus();
		const last = rail.getByRole('link', { name: 'Go to last section' });
		for (const next of [
			...await rail.getByRole('checkbox').all(),
			rail.getByRole('button', { name: 'Apply controls' }),
			rail.getByRole('button', { name: 'Hide controls' }),
			last,
		]) {
			await page.keyboard.press('Tab');
			await expect(next).toBeFocused();
		}
		await expect(last).toBeInViewport({ ratio: 1 });
		expect(await rail.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
		await rail.evaluate((element) => { element.scrollTop = element.scrollHeight; });
		await expect.poll(remaining).toBeLessThanOrEqual(1);
		await expect.poll(opacity).toBe('0');
		await rail.evaluate((element) => { element.scrollTop = 0; });
		await expect.poll(opacity).toBe('1');
		await page.goto('/app-frame/controls-rail');
		await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
		await expect.poll(remaining).toBe(0);
		await expect.poll(opacity).toBe('0');
	});
}

test('Controls keep their input, scroll position and focus across presentations', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await openLongReport(page);
	const pill = page.locator('.surface-rail-pill');
	const dialog = page.getByRole('dialog', { name: 'Controls' });
	const panel = page.locator('.surface-rail-sheet');
	const input = page.getByRole('textbox', { name: 'Report name' });
	const last = dialog.getByRole('link', { name: 'Go to last section' });
	const original = await page.locator('[data-slot="surface-rail"] input[type="text"]').evaluateHandle((input) => ({
		input,
		parent: input.closest('[data-slot="surface-rail"]')?.parentElement,
	}));

	await expect(dialog).toBeHidden();
	await pill.click();
	await expect(dialog).toHaveAttribute('aria-modal', 'true');
	await expect(dialog.getByText('Presentation: mobile')).toBeVisible();
	const close = dialog.getByRole('button', { name: 'Close controls', exact: true });
	const handle = dialog.getByRole('slider', { name: 'Controls' });
	const scrollBody = dialog.locator('[data-slot="surface-rail-body"]');
	await expect(close).toBeFocused();
	await expect(close).toBeInViewport({ ratio: 1 });
	await expect(close).toHaveAttribute('data-slot', 'surface-rail-close');
	await expect(panel).toHaveCSS('box-shadow', 'none');
	const carrier = page.locator('.surface-rail-carrier');
	await expect.poll(async () => {
		const [sheetBox, pillBox] = await Promise.all([dialog.boundingBox(), pill.boundingBox()]);
		return pillBox!.y - sheetBox!.y - sheetBox!.height;
	}).toBeCloseTo(4, 0);
	await expect.poll(async () => {
		const [sheetBox, carrierBox] = await Promise.all([dialog.boundingBox(), carrier.boundingBox()]);
		return carrierBox!.width - sheetBox!.width;
	}).toBeCloseTo(12, 0);
	const initialBox = (await dialog.boundingBox())!;
	expect(initialBox.height).toBeLessThanOrEqual(844 * 0.7);

	// Draggable / keyboard-resizable top handle expands to tall (up to 88dvh) and compact (42dvh).
	await handle.focus();
	await page.keyboard.press('ArrowUp');
	await expect(dialog).toHaveAttribute('data-detent', 'tall');
	await expect.poll(async () => (await dialog.boundingBox())!.height).toBeGreaterThan(844 * 0.72);
	await page.keyboard.press('Home');
	await expect(dialog).toHaveAttribute('data-detent', 'compact');
	await expect.poll(async () => (await dialog.boundingBox())!.height).toBeLessThan(initialBox.height - 20);
	await page.keyboard.press('ArrowUp');
	await expect(dialog).toHaveAttribute('data-detent', 'mid');

	const body = page.locator('body');
	const userSelect = await body.evaluate((element) => element.style.userSelect);
	const field = (await input.boundingBox())!;
	await page.mouse.move(field.x + field.width / 2, field.y + field.height / 2);
	await page.mouse.down();
	try {
		expect(await body.evaluate((element) => element.style.userSelect)).toBe(userSelect);
	} finally {
		await page.mouse.up();
	}

	await input.fill('Morning service');
	await last.scrollIntoViewIfNeeded();
	await expect(last).toBeInViewport({ ratio: 1 });
	await last.focus();
	await page.keyboard.press('Tab');
	await expect(dialog.getByRole('button', { name: 'Close controls', exact: true })).toBeFocused();
	await last.focus();
	const scrollTop = await scrollBody.evaluate((element) => element.scrollTop);
	expect(scrollTop).toBeGreaterThan(0);
	await page.keyboard.press('Escape');
	await expect(panel).toBeHidden();
	await expect(pill).toBeFocused();

	await page.keyboard.press('Enter');
	await expect(input).toHaveValue('Morning service');
	await expect(last).toBeFocused();
	await expect(last).toBeInViewport({ ratio: 1 });
	expect(await scrollBody.evaluate((element) => element.scrollTop)).toBe(scrollTop);
	await last.click();
	await expect(page).toHaveURL(/#last-section$/);
	await expect(panel).toBeHidden();
	await expect(pill).toBeFocused();

	await pill.click();
	await expect(dialog).toBeVisible();
	const pageScroll = await page.evaluate(() => window.scrollY);
	await page.mouse.move(5, 10);
	await page.mouse.wheel(0, -250);
	await page.evaluate(() => new Promise<void>((resolve) => {
		requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
	}));
	expect(await page.evaluate(() => window.scrollY)).toBe(pageScroll);
	await page.mouse.click(5, 10);
	await expect(panel).toBeHidden();
	await expect(pill).toBeFocused();

	await pill.click();
	await dialog.getByRole('button', { name: 'Apply controls' }).click();
	await expect(panel).toBeHidden();
	await expect(pill).toBeFocused();

	await pill.click();
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect(page.getByRole('complementary', { name: 'Controls' }).getByText('Presentation: desktop')).toBeVisible();
	await expect(input).toHaveValue('Morning service');
	await expect(pill).toBeHidden();

	await page.setViewportSize({ width: 390, height: 844 });
	await expect(panel).toBeHidden();
	await pill.click();
	await expect(input).toHaveValue('Morning service');
	expect(await input.evaluate((input, saved) =>
		input === saved.input && input.closest('[data-slot="surface-rail"]')?.parentElement === saved.parent, original)).toBe(true);
	await original.dispose();

	await dialog.getByRole('button', { name: 'Hide controls' }).click();
	await expect(pill).toHaveCount(0);
	await expect(panel).toBeHidden();
	await page.getByRole('button', { name: 'Show controls' }).click();
	await pill.click();
	await expect(input).toHaveValue('Morning service');
});

test('the modal hides page content and preserves an owned portaled popup', async ({ page }) => {
	await openLongReport(page);
	const main = page.locator('main');
	const heading = page.getByRole('heading', { name: 'Service report', exact: true });
	const home = page.getByRole('link', { name: 'Gallery home' });
	const show = page.getByRole('button', { name: 'Show controls' });
	await main.evaluate((element) => element.setAttribute('aria-hidden', 'false'));
	await page.evaluate(() => {
		const host = document.createElement('div');
		host.innerHTML = '<button>Background tool</button><div hidden id="rail-portaled-options" role="listbox" aria-label="Rail options"><div role="option">Morning</div></div>';
		document.body.append(host);
	});

	const pill = page.locator('.surface-rail-pill');
	await pill.click();
	await expect(heading).toHaveCount(0);
	await expect(home).toHaveCount(0);
	await expect(show).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Controls · Close controls' })).toBeVisible();

	await page.getByRole('textbox', { name: 'Report name' }).evaluate((element) => {
		const popup = document.getElementById('rail-portaled-options')!;
		element.setAttribute('aria-controls', popup.id);
		popup.hidden = false;
	});
	await expect(page.getByRole('option', { name: 'Morning' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Background tool' })).toHaveCount(0);

	await page.keyboard.press('Escape');
	await expect(pill).toBeFocused();
	await expect(heading).toBeVisible();
	await expect(home).toBeVisible();
	await expect(main).toHaveAttribute('aria-hidden', 'false');

	await pill.click();
	await expect(heading).toHaveCount(0);
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect(heading).toBeVisible();
	await expect(main).toHaveAttribute('aria-hidden', 'false');
});

test('Controls show and hide without animation @motion', async ({ page }) => {
	await openLongReport(page);
	const panel = page.locator('.surface-rail-sheet');
	const pill = page.locator('.surface-rail-pill');
	await pill.click();
	await expect(panel).toBeVisible();
	await expect(panel).toHaveCSS('transition-duration', '0s');
	await page.keyboard.press('Escape');
	await expect(panel).toBeHidden();
	await expect(panel).toHaveCSS('transition-duration', '0s');
	await expect(pill).toBeFocused();
});

test('slow-dragging a pill-backed Controls sheet to a capped ceiling lands on tall', async ({ page }) => {
	await openLongReport(page);
	// Cap --surface-rail-max-height below the uncapped mid/tall midpoint (0.78 * 844 = 658.3px).
	await page.addStyleTag({
		content: '[data-slot="surface-rail-mobile"] { --surface-rail-sheet-clearance: 132px !important; --chrome-offset: 132px !important; }',
	});
	const pill = page.locator('.surface-rail-pill');
	const dialog = page.getByRole('dialog', { name: 'Controls' });
	const handle = dialog.getByRole('slider', { name: 'Controls' });

	await pill.click();
	await expect(dialog).toHaveAttribute('data-detent', 'mid');
	await expect.poll(async () => {
		const [sheetBox, pillBox] = await Promise.all([dialog.boundingBox(), pill.boundingBox()]);
		return pillBox!.y - sheetBox!.y - sheetBox!.height;
	}).toBeCloseTo(4, 0);

	const midBox = (await dialog.boundingBox())!;
	const handleBox = (await handle.boundingBox())!;
	const startX = handleBox.x + handleBox.width / 2;
	const startY = handleBox.y + handleBox.height / 2;

	// Drag slowly up to the 644px ceiling and settle so release velocity is 0 (no flick assist).
	await page.mouse.move(startX, startY);
	await page.mouse.down();
	await page.mouse.move(startX, startY - 80, { steps: 10 });
	await page.waitForTimeout(120);
	await page.mouse.up();

	await expect(dialog).toHaveAttribute('data-detent', 'tall');
	await expect.poll(async () => (await dialog.boundingBox())!.height).toBeGreaterThan(midBox.height + 20);
	expect((await dialog.boundingBox())!.height).toBeLessThan(844 * 0.78);
});

test('dragging Controls reaches the top of the screen and holds the user chosen height', async ({ page }) => {
	await openLongReport(page);
	const pill = page.locator('.surface-rail-pill');
	const dialog = page.getByRole('dialog', { name: 'Controls' });
	const handle = dialog.getByRole('slider', { name: 'Controls' });

	await pill.click();
	await expect(dialog).toHaveAttribute('data-detent', 'mid');
	const midBox = (await dialog.boundingBox())!;

	// Drag upward to a custom intermediate height (~76% of viewport) and hold without snapping back to 68dvh.
	const firstHandle = (await handle.boundingBox())!;
	const x = firstHandle.x + firstHandle.width / 2;
	const firstStartY = firstHandle.y + firstHandle.height / 2;
	await page.mouse.move(x, firstStartY);
	await page.mouse.down();
	await page.mouse.move(x, firstStartY - 80, { steps: 10 });
	await page.waitForTimeout(120);
	await page.mouse.up();

	await expect(dialog).toHaveAttribute('data-custom-height', 'true');
	const customBox = (await dialog.boundingBox())!;
	expect(customBox.height).toBeGreaterThan(midBox.height + 60);
	expect(customBox.height).toBeLessThan(midBox.height + 100);

	// Continue dragging all the way to the top edge of the viewport over the header.
	const secondHandle = (await handle.boundingBox())!;
	const secondStartY = secondHandle.y + secondHandle.height / 2;
	await page.mouse.move(x, secondStartY);
	await page.mouse.down();
	await page.mouse.move(x, 8, { steps: 12 });
	await page.waitForTimeout(120);
	await page.mouse.up();

	await expect(dialog).toHaveAttribute('data-detent', 'tall');
	const topBox = (await dialog.boundingBox())!;
	expect(topBox.y).toBeLessThanOrEqual(16);
	expect(topBox.height).toBeGreaterThan(844 * 0.85);

	// Keyboard Home clears the custom height and returns cleanly to compact; End reaches full top again.
	await handle.focus();
	await page.keyboard.press('Home');
	await expect(dialog).toHaveAttribute('data-detent', 'compact');
	await expect(dialog).not.toHaveAttribute('data-custom-height');
	await expect.poll(async () => (await dialog.boundingBox())!.height).toBeLessThan(midBox.height - 20);

	await page.keyboard.press('End');
	await expect(dialog).toHaveAttribute('data-detent', 'tall');
	await expect.poll(async () => (await dialog.boundingBox())!.y).toBeLessThanOrEqual(16);
});
