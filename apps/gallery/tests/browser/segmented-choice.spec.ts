import { expect, test, type Locator } from '@playwright/test';
import { expectAccessible, expectNoHorizontalOverflow } from '@yesid/config/playwright';
import { openRoute } from './gallery.js';

const FIXTURES = [
	'en-2',
	'en-3',
	'en-4',
	'en-6',
	'fr-2',
	'fr-3',
	'fr-4',
	'fr-6',
	'app-en-4',
	'app-fr-4',
] as const;

/** Words the browser split across lines: a whole word is one text range on one line. */
function splitWords(locator: Locator): Promise<string[]> {
	return locator.evaluateAll((elements) =>
		elements.flatMap((element) => {
			const split: string[] = [];
			const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
			for (let node = walker.nextNode(); node; node = walker.nextNode()) {
				for (const word of node.textContent!.matchAll(/\S+/g)) {
					const range = document.createRange();
					range.setStart(node, word.index);
					range.setEnd(node, word.index + word[0].length);
					if ([...range.getClientRects()].filter((rect) => rect.width > 0).length > 1) {
						split.push(word[0]);
					}
				}
			}
			return split;
		}),
	);
}

/** Distinct column x-coordinates occupied by segments inside a joined-grid radiogroup. */
function columnCount(group: Locator): Promise<number> {
	return group.locator('[role="radio"]').evaluateAll((buttons) => {
		const lefts = new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().left)));
		return lefts.size;
	});
}

/** Checks that no segment overflows its own box or its parent radiogroup. */
async function expectNoSegmentOverflow(group: Locator, label: string): Promise<void> {
	const result = await group.evaluate((root) => {
		const rootRect = root.getBoundingClientRect();
		const rootOverflow = root.scrollWidth - root.clientWidth;
		const segments = [...root.querySelectorAll<HTMLElement>('[role="radio"]')].map((button) => {
			const rect = button.getBoundingClientRect();
			return {
				text: button.textContent?.trim() ?? '',
				scrollOverflow: button.scrollWidth - button.clientWidth,
				exceedsLeft: rect.left < rootRect.left - 0.5,
				exceedsRight: rect.right > rootRect.right + 0.5,
			};
		});
		return { rootOverflow, segments };
	});
	expect(result.rootOverflow, `${label}: radiogroup horizontal overflow`).toBeLessThanOrEqual(0);
	for (const segment of result.segments) {
		expect(segment.scrollOverflow, `${label} "${segment.text}": scrollWidth overflow`).toBeLessThanOrEqual(0);
		expect(segment.exceedsLeft, `${label} "${segment.text}": exceeds group left`).toBe(false);
		expect(segment.exceedsRight, `${label} "${segment.text}": exceeds group right`).toBe(false);
	}
}

test.describe('SegmentedChoice joined-grid reflow', () => {
	test.beforeEach(({}, testInfo) => {
		test.skip(testInfo.project.name !== 'desktop', 'One project sets every width and text size');
	});

	for (const width of [320, 390]) {
		test(`keeps words whole without overflow at ${width}px and 200% text`, async ({ page }) => {
			await openRoute(page, '/segmented-choice', { width, height: 900 });
			await page.addStyleTag({ content: 'html { font-size: 200%; }' });
			await page.evaluate(() => document.fonts.ready);

			for (const fixture of FIXTURES) {
				const group = page.locator(`[data-fixture="${fixture}"] [data-slot="segmented-choice"]`);
				const segments = group.locator('[role="radio"]');
				expect(await splitWords(segments), `${fixture} at ${width}px 200%`).toEqual([]);
				await expectNoSegmentOverflow(group, `${fixture} at ${width}px 200%`);
			}
			await expectNoHorizontalOverflow(page);
		});
	}

	for (const width of [320, 390, 1440]) {
		test(`keeps two columns at ${width}px and 100% text`, async ({ page }) => {
			await openRoute(page, '/segmented-choice', { width, height: 900 });

			for (const fixture of FIXTURES) {
				const group = page.locator(`[data-fixture="${fixture}"] [data-slot="segmented-choice"]`);
				expect(await columnCount(group), `${fixture} at ${width}px 100%`).toBe(2);
				expect(await splitWords(group.locator('[role="radio"]')), `${fixture} at ${width}px 100%`).toEqual([]);
				await expectNoSegmentOverflow(group, `${fixture} at ${width}px 100%`);
			}
			await expectNoHorizontalOverflow(page);
		});
	}

	test('preserves keyboard navigation, roving tabindex, selection, focus ring, and hover in both 1-column and 2-column layouts', async ({ page }) => {
		for (const { width, textSize, expectedCols } of [
			{ width: 390, textSize: 100, expectedCols: 2 },
			{ width: 320, textSize: 200, expectedCols: 1 },
		]) {
			await openRoute(page, '/segmented-choice', { width, height: 900 });
			if (textSize !== 100) {
				await page.addStyleTag({ content: `html { font-size: ${textSize}%; }` });
				await page.evaluate(() => document.fonts.ready);
			}

			const group = page.locator('[data-fixture="en-6"] [data-slot="segmented-choice"]');
			expect(await columnCount(group)).toBe(expectedCols);

			const radios = group.locator('[role="radio"]');
			const lastMonth = group.getByRole('radio', { name: 'Last month' });
			const lastQuarter = group.getByRole('radio', { name: 'Last quarter' });
			const today = group.getByRole('radio', { name: 'Today' });

			// Roving tabindex starts on the active radio.
			await expect(lastMonth).toHaveAttribute('aria-checked', 'true');
			await expect(lastMonth).toHaveAttribute('tabindex', '0');
			await expect(lastQuarter).toHaveAttribute('tabindex', '-1');

			// Focus via keyboard shows inset focus outline inside the clipped grid.
			await lastMonth.focus();
			await page.keyboard.press('ArrowRight');
			await expect(lastQuarter).toBeFocused();
			await expect(lastQuarter).toHaveAttribute('aria-checked', 'true');
			await expect(lastQuarter).toHaveAttribute('tabindex', '0');
			await expect(lastMonth).toHaveAttribute('tabindex', '-1');
			await expect(lastQuarter).toHaveCSS('outline-style', 'solid');
			await expect(lastQuarter).toHaveCSS('outline-width', '2px');
			await expect(lastQuarter).toHaveCSS('outline-offset', '-3px');

			// Next ArrowRight skips disabled "Last year" and wraps to "Today".
			await page.keyboard.press('ArrowRight');
			await expect(today).toBeFocused();
			await expect(today).toHaveAttribute('aria-checked', 'true');

			// ArrowLeft skips disabled "Last year" and returns to "Last quarter".
			await page.keyboard.press('ArrowLeft');
			await expect(lastQuarter).toBeFocused();
			await expect(lastQuarter).toHaveAttribute('aria-checked', 'true');

			// Active segment carries primary fill; inactive segments paint their own background.
			const paints = await radios.evaluateAll((buttons) =>
				buttons.map((button) => ({
					active: button.getAttribute('aria-checked') === 'true',
					bg: getComputedStyle(button).backgroundColor,
					color: getComputedStyle(button).color,
				})),
			);
			const activePaint = paints.find((p) => p.active)!;
			const inactivePaint = paints.find((p) => !p.active)!;
			expect(activePaint.bg).not.toBe('rgba(0, 0, 0, 0)');
			expect(inactivePaint.bg).not.toBe('rgba(0, 0, 0, 0)');
			expect(activePaint.bg).not.toBe(inactivePaint.bg);

			// Hover on an inactive enabled segment changes text color without adding a shadow.
			const hovered = group.getByRole('radio', { name: 'Yesterday' });
			const restColor = await hovered.evaluate((el) => getComputedStyle(el).color);
			await hovered.hover();
			const hoverPaint = await hovered.evaluate((el) => {
				const s = getComputedStyle(el);
				return { color: s.color, boxShadow: s.boxShadow };
			});
			expect(hoverPaint.color).not.toBe(restColor);
			expect(hoverPaint.boxShadow).toBe('none');
		}
	});
});

test.describe('SegmentedChoice joined-grid themes and forced colors', { tag: '@theme' }, () => {
	test('stays accessible in both themes at 320px and 200% text', async ({ page }, testInfo) => {
		await openRoute(page, '/segmented-choice', { width: 320, height: 900 });
		await expect(page.locator('html')).toHaveAttribute('data-theme', testInfo.project.name);
		await page.addStyleTag({ content: 'html { font-size: 200%; }' });
		await page.evaluate(() => document.fonts.ready);
		await expectAccessible(page);
		await expectNoHorizontalOverflow(page);
	});

	for (const { width, textSize, expectedCols } of [
		{ width: 320, textSize: 200, expectedCols: 1 },
		{ width: 390, textSize: 100, expectedCols: 2 },
	]) {
		test(`preserves distinct active selection, drawn borders, and focus ring in forced colors (${expectedCols}-column)`, async ({ page }) => {
			await page.emulateMedia({ forcedColors: 'active' });
			await openRoute(page, '/segmented-choice', { width, height: 900 });
			if (textSize !== 100) {
				await page.addStyleTag({ content: `html { font-size: ${textSize}%; }` });
				await page.evaluate(() => document.fonts.ready);
			}

			const group = page.locator('[data-fixture="en-4"] [data-slot="segmented-choice"]');
			expect(await columnCount(group)).toBe(expectedCols);

			const active = group.getByRole('radio', { name: 'Last month' });
			const inactive = group.getByRole('radio', { name: 'Yesterday' });

			// Unfocused enabled active segment stays visually distinct from inactive segments.
			const unfocused = await group.evaluate((root) => {
				const selected = root.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')!;
				const other = root.querySelector<HTMLElement>('[role="radio"][aria-checked="false"]')!;
				const s = getComputedStyle(selected);
				const o = getComputedStyle(other);
				return {
					active: { bg: s.backgroundColor, color: s.color, adjust: s.forcedColorAdjust },
					inactive: {
						bg: o.backgroundColor,
						color: o.color,
						borderTopStyle: o.borderTopStyle,
						borderTopWidth: o.borderTopWidth,
						borderLeftStyle: o.borderLeftStyle,
						borderLeftWidth: o.borderLeftWidth,
					},
				};
			});
			expect(unfocused.active.adjust).toBe('none');
			expect(unfocused.active.bg).not.toBe(unfocused.inactive.bg);
			expect(unfocused.active.color).not.toBe(unfocused.inactive.color);
			// Separators are real drawn borders in forced colors, not background-only gaps.
			expect(unfocused.inactive.borderTopStyle).toBe('solid');
			expect(unfocused.inactive.borderTopWidth).toBe('1px');
			expect(unfocused.inactive.borderLeftStyle).toBe('solid');
			expect(unfocused.inactive.borderLeftWidth).toBe('1px');

			// Focus remains clearly visible on top of the Highlight active fill.
			await active.focus();
			await page.keyboard.press('ArrowRight');
			const next = group.getByRole('radio', { name: 'All time' });
			await expect(next).toBeFocused();
			await expect(next).toHaveAttribute('aria-checked', 'true');
			await expect(next).toHaveCSS('outline-style', 'solid');
			await expect(next).toHaveCSS('outline-width', '2px');
			await expect(next).toHaveCSS('outline-offset', '-4px');
			const focused = await next.evaluate((el) => {
				const s = getComputedStyle(el);
				return { bg: s.backgroundColor, color: s.color, outlineColor: s.outlineColor };
			});
			expect(focused.outlineColor).toBe(focused.color);
			expect(focused.outlineColor).not.toBe(focused.bg);
		});
	}
});
