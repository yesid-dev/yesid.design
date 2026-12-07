import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoHorizontalOverflow } from '@yesid/config/playwright';
import { openRoute } from './gallery.js';

test.describe('Switch and Stamp', { tag: '@theme' }, () => {
	for (const { width, textSize } of [
		{ width: 390, textSize: 100 },
		{ width: 390, textSize: 200 },
		{ width: 1440, textSize: 100 },
	]) {
		test(`service updates at ${width}px and ${textSize}% text`, async ({ page }, testInfo) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto('/live-controls');
			await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
			await expect(page.locator('html')).toHaveAttribute('data-theme', testInfo.project.name);
			await page.addStyleTag({ content: `html { font-size: ${textSize}%; }` });
			await page.evaluate(() => document.fonts.ready);

			const control = page.getByRole('switch', { name: 'Pause live updates' });
			const stamp = page.getByRole('region', { name: 'Service updates' }).locator('[data-slot="stamp"]');
			const bounds = (await control.boundingBox())!;
			expect(bounds.width).toBeGreaterThanOrEqual(44);
			expect(bounds.height).toBeGreaterThanOrEqual(44);
			await expect(control).toHaveAttribute('aria-checked', 'false');
			await expect(control.getByText('Live', { exact: true })).toBeVisible();
			await expect(stamp.locator('.stamp-mark')).toBeVisible();

			await page.getByRole('button', { name: 'toggle theme' }).focus();
			await page.keyboard.press('Tab');
			await expect(control).toBeFocused();
			await expect(control).toHaveCSS('outline-style', 'solid');
			await expect(control).toHaveCSS('outline-width', '2px');
			await page.keyboard.press('Space');
			await expect(control).toHaveAttribute('aria-checked', 'true');
			await expect(control.getByText('Paused', { exact: true })).toBeVisible();
			await expect(stamp).toHaveText('Paused · last updated at 2 p.m.');
			const pauseMark = stamp.locator('.stamp-pause');
			await expect(pauseMark).toBeVisible();
			await expect(pauseMark).toHaveCSS('border-inline-start-style', 'solid');
			await expect(pauseMark).toHaveCSS('border-inline-end-style', 'solid');
			await expect(stamp.locator('.stamp-mark')).toHaveCount(0);
			await expectAccessible(page);
			await page.keyboard.press('Enter');
			await expect(control).toHaveAccessibleName('Pause live updates');
			await expect(control).toHaveAttribute('aria-checked', 'false');
			await expect(stamp).toHaveText('Live · last updated at 2 p.m.');
			await expectNoHorizontalOverflow(page);
		});
	}

	for (const { width, textSize } of [{ width: 1440, textSize: 100 }, { width: 320, textSize: 200 }]) {
		test(`live age keeps its neighbours in place at ${width}px and ${textSize}% text`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.emulateMedia({ reducedMotion: 'no-preference' });
			await page.clock.install({ time: new Date('2026-11-27T12:00:00Z') });
			await page.clock.pauseAt(new Date('2026-11-27T12:00:09Z'));

			// Let the prerendered page paint before releasing the hydration entry point.
			let resumeHydration!: () => void;
			const hydration = new Promise<void>((resolve) => { resumeHydration = resolve; });
			await page.route('**/_app/immutable/entry/start.*.js', async (route) => {
				await hydration;
				await route.continue();
			});
			await page.goto('/live-controls', { waitUntil: 'commit' });
			await page.addStyleTag({ content: `html { font-size: ${textSize}%; }` });
			const row = page.getByTestId('live-age-row');
			const stamp = row.locator('[data-slot="stamp"]');
			const bounds = () => row.locator(':scope > *').evaluateAll((children) =>
				children.map((element) => element.getBoundingClientRect().toJSON()));
			const expectAge = (age: string) => expect.poll(() => stamp.ariaSnapshot()).toBe(
				`- text: Service information updated ${age} ago`,
			);

			let initialBounds;
			try {
				await expect(stamp).toMatchAriaSnapshot('- text: Live service');
				await page.evaluate(() => document.fonts.ready);
				initialBounds = await bounds();
			} finally {
				resumeHydration();
			}
			await expectAge('9 s');
			expect(await bounds()).toEqual(initialBounds);
			await page.clock.runFor(1000);
			await expectAge('10 s');
			expect(await bounds()).toEqual(initialBounds);
			await page.clock.runFor(49_000);
			await expectAge('59 s');
			expect(await bounds()).toEqual(initialBounds);
			await page.clock.runFor(1000);
			await expectAge('1 min');
			expect(await bounds()).toEqual(initialBounds);
			if (textSize === 200) {
				const visibleText = stamp.getByText('Service information updated 1 min ago', { exact: true });
				expect(await visibleText.evaluate((element) => {
					const range = document.createRange();
					range.selectNodeContents(element);
					return range.getClientRects().length;
				})).toBeGreaterThan(1);
			}
			await page.clock.fastForward(480_000);
			await expectAge('9 min');
			expect(await bounds()).toEqual(initialBounds);
			await page.clock.fastForward(60_000);
			await expectAge('10 min');
			expect(await bounds()).toEqual(initialBounds);
			await expectNoHorizontalOverflow(page, ['[data-testid="live-age-row"]', '[data-slot="stamp"]']);
			await page.clock.resume();
			await expectAccessible(page, { include: '[data-testid="live-age-row"]' });
		});
	}

	test('the switch and pause mark stay visible in forced colors', async ({ page }) => {
		await page.emulateMedia({ forcedColors: 'active' });
		await page.goto('/live-controls');
		await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
		const control = page.getByRole('switch', { name: 'Pause live updates' });
		await control.press('Space');
		await expect(control).toHaveAttribute('aria-checked', 'true');
		await expect(control).toHaveCSS('outline-style', 'solid');
		await expect(control.getByText('Paused', { exact: true })).toBeVisible();
		await expect(page.locator('.stamp-pause')).toHaveCSS('border-inline-start-width', '2px');
	});
});

test.describe('Switch in a narrow rail', () => {
	for (const textSize of [100, 200]) {
		const contract =
			textSize === 100
				? "keeps the state chip beside the label's first line"
				: 'keeps words whole without horizontal overflow';
		test(`${contract} at ${textSize}% text`, async ({ page }) => {
			await openRoute(page, '/live-controls');
			await page.addStyleTag({ content: `html { font-size: ${textSize}%; }` });
			await page.evaluate(() => document.fonts.ready);

			const rail = page.getByTestId('narrow-rail');
			const railBox = (await rail.boundingBox())!;
			for (const name of ['Suspendre les mises à jour', 'Pause']) {
				const layout = await rail.getByRole('switch', { name }).evaluate((control) => {
					const [label, chip] = [...control.children] as HTMLElement[];
					const range = document.createRange();
					range.selectNodeContents(label);
					const lines = [...range.getClientRects()];
					const words = [...label.textContent!.matchAll(/\S+/g)].map((match) => {
						const word = document.createRange();
						word.setStart(label.firstChild!, match.index);
						word.setEnd(label.firstChild!, match.index + match[0].length);
						return word.getClientRects().length;
					});
					const box = control.getBoundingClientRect();
					const style = getComputedStyle(control);
					return {
						box: box.toJSON(),
						contentEnd: box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight),
						firstLine: lines[0]!.toJSON(),
						lastLine: lines.at(-1)!.toJSON(),
						chip: chip!.getBoundingClientRect().toJSON(),
						words,
					};
				});
				// The label wraps between words, never inside one.
				expect(layout.words.every((rects) => rects === 1)).toBe(true);
				expect(layout.box.right).toBeLessThanOrEqual(railBox.x + railBox.width + 0.5);
				if (textSize === 100) {
					// The chip shares the label's first line and ends at the control's inline end.
					expect(layout.chip.top).toBeLessThan(layout.firstLine.bottom);
					expect(layout.chip.bottom).toBeGreaterThan(layout.firstLine.top);
					expect(Math.abs(layout.chip.right - layout.contentEnd)).toBeLessThanOrEqual(1);
					// The content block stays centred in the control.
					const above = layout.firstLine.top - layout.box.top;
					const below = layout.box.bottom - layout.lastLine.bottom;
					expect(Math.abs(above - below)).toBeLessThanOrEqual(2);
				}
			}
			const french = rail.getByRole('switch', { name: 'Suspendre les mises à jour' });
			if (textSize === 100) {
				// The French label is wider than the rail, so it wraps beside the chip.
				expect(await french.evaluate((control) => {
					const range = document.createRange();
					range.selectNodeContents(control.firstElementChild!);
					return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
				})).toBeGreaterThan(1);
			}
			await expectNoHorizontalOverflow(page);
		});
	}
});
