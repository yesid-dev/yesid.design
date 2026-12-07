import { expect, test, type Locator } from '@playwright/test';
import { expectAccessible } from '@yesid/config/playwright';

import { openGallery } from './gallery.js';

function placement(listbox: Locator, scrollTop?: number) {
	return listbox.evaluate((list, scrollTop) => {
		if (scrollTop !== undefined) window.scrollTo({ top: scrollTop, behavior: 'instant' });
		const input = document.querySelector('[role="combobox"]')!.getBoundingClientRect();
		const rect = list.getBoundingClientRect();
		const above = rect.bottom <= input.top;
		return {
			scrollY,
			above,
			gap: above ? input.top - rect.bottom : rect.top - input.bottom,
			top: rect.top,
			bottom: rect.bottom,
			height: innerHeight,
		};
	}, scrollTop);
}

for (const fixed of [true, false]) {
	for (const openWith of ['pointer', 'keyboard'] as const) {
		test(`combobox stays anchored in ${fixed ? 'a fixed panel' : 'normal flow'} when opened by ${openWith}`, async ({
			page,
		}) => {
			const flipped = openWith === 'keyboard';
			await page.goto('/combobox');
			await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
			const panel = page.getByTestId('combobox-panel');
			const input = panel.getByRole('combobox', { name: 'Measure' });
			const listbox = page.getByRole('listbox', { name: 'Measure' });
			await panel.evaluate((element, { fixed, flipped }) => {
				document.documentElement.style.scrollPaddingBlockEnd = '80px';
				element.toggleAttribute('data-fixed', fixed);
				element.toggleAttribute('data-flipped', flipped);
				const rect = element.getBoundingClientRect();
				const top = flipped ? innerHeight - rect.height : 132;
				window.scrollTo({ top: fixed ? 100 : rect.top - top, behavior: 'instant' });
			}, { fixed, flipped });
			if (openWith === 'keyboard') {
				await input.evaluate((element) => element.focus({ preventScroll: true }));
			}
			const initialScroll = await page.evaluate(() => scrollY);
			expect(initialScroll).toBeGreaterThan(0);
			await expect(panel).toHaveCSS('position', fixed ? 'fixed' : 'static');

			if (openWith === 'pointer') {
				await panel.getByRole('button', { name: 'Measure' }).click();
			} else {
				await input.press('ArrowDown');
			}
			await expect(listbox).toBeVisible();
			await expect(listbox).toHaveCSS('overscroll-behavior-y', 'contain');
			await expect.poll(async () => (await placement(listbox)).gap).toBeCloseTo(6, 0);
			const opened = await placement(listbox);
			expect(opened.scrollY, 'opening preserves document scroll').toBe(initialScroll);
			expect(opened.above).toBe(flipped);
			expect(opened.top).toBeGreaterThanOrEqual(-1);
			expect(opened.bottom).toBeLessThanOrEqual(opened.height + 1);

			if (fixed) {
				// Read in the same frame as the scroll, before floating-ui can reposition an absolute list.
				const duringScroll = await placement(listbox, opened.scrollY + 100);
				expect(duringScroll.scrollY).toBe(opened.scrollY + 100);
				expect(duringScroll.above).toBe(flipped);
				expect(duringScroll.gap, 'the list stays attached during document scroll').toBeCloseTo(6, 0);
			}

			const scrollBeforeSelection = opened.scrollY + (fixed ? 100 : 0);
			const optionName = flipped ? 'Measure 12' : 'Measure 1';
			const option = listbox.getByRole('option', { name: optionName, exact: true });
			if (openWith === 'keyboard') {
				const first = listbox.getByRole('option', { name: 'Measure 1', exact: true });
				await expect(first).toHaveAttribute('data-highlighted', '');
				const options = await listbox.getByRole('option').count();
				for (let index = 1; index < options; index++) await input.press('ArrowDown');
				await expect(option).toHaveAttribute('data-highlighted', '');
				await expect.poll(() => listbox.evaluate((list) =>
					list.scrollTop + list.querySelector('[role="presentation"]')!.scrollTop,
				)).toBeGreaterThan(0);
				expect(await page.evaluate(() => scrollY), 'keyboard highlighting preserves document scroll').toBe(scrollBeforeSelection);
			}

			const edgeCrossings = await page.evaluate(() =>
				[...document.querySelectorAll('body *')].flatMap((element) => {
					const { width, left, right } = element.getBoundingClientRect();
					const outside = left < -1 || right > document.documentElement.clientWidth + 1;
					const visible = element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
					return width > 1 && outside && visible ? [element.outerHTML.slice(0, 120)] : [];
				}),
			);
			expect(edgeCrossings).toEqual([]);
			// A hit at the visible option proves the portal paints above the overlapping panel.
			await expect.poll(() => option.evaluate((item) => {
				const { x, y, width, height } = item.getBoundingClientRect();
				return item.contains(document.elementFromPoint(x + width / 2, y + height / 2));
			})).toBe(true);
			await option.click();
			await expect(input).toHaveValue(optionName);
			await expect(listbox).toBeHidden();
			expect(await page.evaluate(() => scrollY), 'selection preserves document scroll').toBe(scrollBeforeSelection);
		});
	}
}

async function expectCentred(field: Locator, icon: Locator, target: Locator) {
	await expect(icon).toBeVisible();
	const fieldBox = (await field.boundingBox())!;
	const iconBox = (await icon.boundingBox())!;
	const targetBox = (await target.boundingBox())!;
	expect(Math.abs(iconBox.y + iconBox.height / 2 - fieldBox.y - fieldBox.height / 2)).toBeLessThanOrEqual(1);
	expect(Math.abs(iconBox.x + iconBox.width / 2 - targetBox.x - targetBox.width / 2)).toBeLessThanOrEqual(1);
	expect(targetBox.width).toBeCloseTo(44);
	expect(targetBox.height).toBeCloseTo(44);
}

test('both combobox modes centre the disclosure and the searchable field centres its clear action', async ({ page }, testInfo) => {
	test.skip(testInfo.project.name === 'tablet', 'phone and desktop cover touch and fine layouts');
	await openGallery(page);
	const family = page.locator('[data-gallery-family="primitive:combobox"]');
	const search = family.locator('[data-gallery-state="localized-copy"] [data-slot="combobox"]');
	const input = search.locator('[data-slot="combobox-input"]');
	const open = search.locator('[data-slot="combobox-trigger"]');
	const select = family.locator('[data-gallery-demo="combobox-select-only"] [data-slot="combobox-trigger"]');
	const selectAffordance = select.locator('.combobox-select-chevron');

	await input.scrollIntoViewIfNeeded();
	await expectCentred(input, open.locator('svg'), open);
	await expectCentred(select, selectAffordance.locator('svg'), selectAffordance);
	const searchableHeight = (await input.boundingBox())!.height;
	const selectHeight = (await select.boundingBox())!.height;
	expect(searchableHeight).toBeCloseTo(44);
	expect(selectHeight).toBeCloseTo(searchableHeight);

	await open.click();
	await expectCentred(input, open.locator('svg'), open);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('listbox', { name: 'Choisir une vue opérationnelle' })).toBeHidden();
	const clear = search.locator('[data-slot="combobox-clear"]');
	await expectCentred(input, clear.locator('svg'), clear);
	expect((await input.boundingBox())!.height).toBeCloseTo(searchableHeight);

	await select.press('Enter');
	await expectCentred(select, selectAffordance.locator('svg'), selectAffordance);
	await page.getByRole('listbox', { name: 'Reporting period' }).getByRole('option').first().click();
	expect((await select.boundingBox())!.height).toBeCloseTo(selectHeight);
});

test('a combobox with clearable={false} keeps its value through the keyboard', async ({ page }, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'keyboard selection flow is viewport-independent');
	await openGallery(page);
	const family = page.locator('[data-gallery-family="primitive:combobox"]');
	const demoSelector = '[data-gallery-demo="combobox-required-choice"]';
	const demo = family.locator(demoSelector);
	const combobox = demo.getByRole('combobox', { name: 'Rank by measure' });
	const listbox = page.getByRole('listbox', { name: 'Rank by measure' });
	const ranked = family.getByText(/^Ranked by:/);
	await demo.scrollIntoViewIfNeeded();

	// No clear button: the list trigger is the only button.
	await expect(combobox).toHaveValue('Response time');
	await expect(demo.getByRole('button')).toHaveCount(1);
	await expect(demo.getByRole('button')).toHaveAccessibleName('Rank by measure');

	// Empty the field, then press the keys that would clear an ordinary field.
	await combobox.selectText();
	await combobox.press('Delete');
	await expect(listbox).toBeVisible();
	await expect(combobox).toHaveValue('');
	await expect(listbox.getByRole('option')).toHaveCount(3);
	await combobox.press('Backspace');
	await combobox.press('Delete');
	await expectAccessible(page, { include: demoSelector + ', [role="listbox"][aria-label="Rank by measure"]' });
	await combobox.press('Escape');
	await expect(listbox).toBeHidden();
	await expect(combobox).toHaveValue('Response time');
	await expect(ranked).toHaveText('Ranked by: response-time');

	// Picking the chosen option again keeps it.
	await combobox.press('ArrowDown');
	await expect(listbox.getByRole('option', { name: /Response time/ })).toHaveAttribute('data-highlighted', '');
	await combobox.press('Enter');
	await expect(listbox).toBeHidden();
	await expect(combobox).toHaveValue('Response time');
	await expect(ranked).toHaveText('Ranked by: response-time');

	// Typing still filters, and Enter picks the match.
	await combobox.press('ArrowDown');
	await expect(listbox).toBeVisible();
	await combobox.fill('error');
	await expect(listbox.getByRole('option')).toHaveCount(1);
	await combobox.press('Enter');
	await expect(listbox).toBeHidden();
	await expect(combobox).toHaveValue('Error rate');
	await expect(ranked).toHaveText('Ranked by: error-rate');
	await expect(demo.getByRole('button')).toHaveCount(1);
	await expectAccessible(page, { include: demoSelector });
});

test('a clearable searchable combobox reserves the second tap target only while the clear button is mounted', async ({ page }) => {
	await page.goto('/combobox');
	await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
	const panel = page.getByTestId('combobox-panel');
	const input = panel.getByRole('combobox', { name: 'Measure' });
	const clear = panel.locator('[data-slot="combobox-clear"]');
	const paddingEnd = () => input.evaluate((node) => Number.parseFloat(getComputedStyle(node).paddingInlineEnd));

	await expect(input).toHaveValue('');
	await expect(clear).toHaveCount(0);
	expect(await paddingEnd()).toBeCloseTo(44, 0);

	await panel.getByRole('button', { name: 'Measure' }).click();
	await page.getByRole('listbox', { name: 'Measure' }).getByRole('option', { name: 'Measure 1', exact: true }).click();
	await expect(input).toHaveValue('Measure 1');
	await expect(clear).toHaveCount(1);
	expect(await paddingEnd()).toBeCloseTo(88, 0);

	await clear.click();
	await expect(clear).toHaveCount(0);
	expect(await paddingEnd()).toBeCloseTo(44, 0);
});
