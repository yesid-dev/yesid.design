import { expect, test, type Locator, type Page } from '@playwright/test';

import { openRoute } from './gallery.js';

// WCAG 1.4.4 at phone width: each case sets its own viewport and root text size, so one project runs it.
test.beforeEach(({}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'One run sets the width and text size');
});

async function open(page: Page, text: '100%' | '200%'): Promise<void> {
	await openRoute(page, '/combobox-select-wrap', { width: 320, height: 900 });
	await page.locator('html').evaluate((node, size) => { node.style.fontSize = size; }, text);
	await page.evaluate(() => new Promise<void>((resolve) => {
		requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
	}));
}

type Wrap = {
	text: string;
	lines: string[];
	splitWords: string[];
	clipped: boolean;
	contentWidth: number;
	longestWord: number;
};

/** Reads the rendered lines of a label and the words whose glyphs land on more than one line. */
function readWrap(label: Locator, boxSelector: string): Promise<Wrap> {
	return label.evaluate((node, selector) => {
		const boxNode = node.closest(selector)!;
		const text = node.firstChild as Text;
		const lineOf = (index: number) => {
			const range = document.createRange();
			range.setStart(text, index);
			range.setEnd(text, index + 1);
			return Math.round(range.getBoundingClientRect().top);
		};
		const lines = new Map<number, string>();
		for (let index = 0; index < text.length; index++) {
			const top = lineOf(index);
			lines.set(top, (lines.get(top) ?? '') + text.data[index]);
		}
		const splitWords: string[] = [];
		const widths: number[] = [];
		// Each word's unbroken width, set in the label's own font.
		const probe = document.createElement('span');
		probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
		node.append(probe);
		for (const match of text.data.matchAll(/\S+/g)) {
			const start = match.index;
			const end = start + match[0].length;
			if (lineOf(start) !== lineOf(end - 1)) splitWords.push(match[0]);
			probe.textContent = match[0];
			widths.push(probe.getBoundingClientRect().width);
		}
		probe.remove();
		const outer = (boxNode as HTMLElement).getBoundingClientRect();
		const inner = node.getBoundingClientRect();
		const style = getComputedStyle(boxNode as HTMLElement);
		const contentWidth = outer.width
			- parseFloat(style.paddingInlineStart) - parseFloat(style.paddingInlineEnd)
			- parseFloat(style.borderInlineStartWidth) - parseFloat(style.borderInlineEndWidth);
		const clipped = node.scrollWidth > node.clientWidth + 1
			|| inner.left < outer.left - 0.5 || inner.right > outer.right + 0.5
			|| inner.top < outer.top - 0.5 || inner.bottom > outer.bottom + 0.5;
		return {
			text: text.data,
			lines: [...lines.values()].map((line) => line.trim()),
			splitWords,
			clipped,
			contentWidth,
			longestWord: Math.max(0, ...widths),
		};
	}, boxSelector);
}

const SELECT = '.combobox-select-trigger';

function trigger(page: Page, width: number, lang: 'en' | 'fr'): Locator {
	return page.getByTestId(`select-wrap-${width}-${lang}`).getByRole('combobox');
}

test.describe('select-only combobox labels at 320px', () => {
	test('a 240px field keeps "Both directions" and "Les deux sens" whole at 200% text', async ({ page }) => {
		await open(page, '200%');
		for (const [lang, label, lines] of [
			['en', 'Both directions', ['Both', 'directions']],
			['fr', 'Les deux sens', ['Les deux', 'sens']],
		] as const) {
			const field = trigger(page, 240, lang);
			await expect(field).toHaveText(label);
			const wrap = await readWrap(field.locator('.combobox-select-label'), SELECT);
			expect(wrap.splitWords, `${label}: ${JSON.stringify(wrap.lines)}`).toEqual([]);
			expect(wrap.lines).toEqual(lines);
			expect(wrap.clipped, label).toBe(false);
			// The capped start padding keeps the 44px chevron target and tap height.
			await expect(field).toHaveCSS('padding-inline-start', '12px');
			await expect(field).toHaveCSS('padding-inline-end', '44px');
			expect((await field.boundingBox())!.height).toBeGreaterThanOrEqual(44);
		}
	});

	test('the open list keeps every option word whole at 200% text', async ({ page }) => {
		await open(page, '200%');
		for (const [lang, name] of [['en', 'Direction 240'], ['fr', 'Sens 240']] as const) {
			const field = trigger(page, 240, lang);
			await field.click();
			const listbox = page.getByRole('listbox', { name });
			await expect(listbox).toBeVisible();
			const options = listbox.getByRole('option');
			for (let index = 0; index < await options.count(); index++) {
				const option = options.nth(index);
				const wrap = await readWrap(option.locator('.combobox-item-label'), '[role="option"]');
				expect(wrap.splitWords, `${name} option ${wrap.text}: ${JSON.stringify(wrap.lines)}`).toEqual([]);
				expect(wrap.clipped, wrap.text).toBe(false);
			}
			await page.keyboard.press('Escape');
			await expect(listbox).toBeHidden();
		}
	});

	test('a word longer than a 148px field breaks only as a last resort, inside the field', async ({ page }) => {
		await open(page, '200%');
		const english = await readWrap(trigger(page, 148, 'en').locator('.combobox-select-label'), SELECT);
		// "directions" is wider than the content box, so it alone may break; "Both" stays whole.
		expect(english.contentWidth).toBeLessThan(english.longestWord || Infinity);
		expect(english.splitWords).toEqual(['directions']);
		expect(english.lines[0]).toBe('Both');
		expect(english.clipped).toBe(false);
		const french = await readWrap(trigger(page, 148, 'fr').locator('.combobox-select-label'), SELECT);
		expect(french.splitWords, JSON.stringify(french.lines)).toEqual([]);
		expect(french.clipped).toBe(false);
	});

	test('100% text keeps the v0.73.4 trigger geometry', async ({ page }) => {
		await open(page, '100%');
		// Measured on v0.73.4 in this fixture.
		const before = [
			{ width: 240, lang: 'en', height: 44, labelWidth: 135, labelHeight: 21, lines: ['Both directions'] },
			{ width: 240, lang: 'fr', height: 44, labelWidth: 117, labelHeight: 21, lines: ['Les deux sens'] },
			{ width: 148, lang: 'en', height: 60, labelWidth: 90, labelHeight: 42, lines: ['Both', 'directions'] },
			{ width: 148, lang: 'fr', height: 60, labelWidth: 90, labelHeight: 42, lines: ['Les deux', 'sens'] },
		] as const;
		for (const expected of before) {
			const field = trigger(page, expected.width, expected.lang);
			const geometry = await field.evaluate((node) => {
				const box = node.getBoundingClientRect();
				const label = node.querySelector('.combobox-select-label')!.getBoundingClientRect();
				return {
					width: box.width,
					height: box.height,
					padding: getComputedStyle(node).padding,
					labelInset: label.left - box.left,
					labelWidth: Math.round(label.width),
					labelHeight: Math.round(label.height),
				};
			});
			const { lines } = await readWrap(field.locator('.combobox-select-label'), SELECT);
			expect({ ...geometry, lines }, `${expected.width} ${expected.lang}`).toEqual({
				width: expected.width,
				height: expected.height,
				padding: '8px 44px 8px 12px',
				labelInset: 13,
				labelWidth: expected.labelWidth,
				labelHeight: expected.labelHeight,
				lines: expected.lines,
			});
		}
	});

	test('describedBy reaches the accessible description in both modes, disabled or not', async ({ page }) => {
		await open(page, '100%');
		const described = page.getByTestId('described');
		for (const name of ['Disabled direction', 'Described direction', 'Disabled line']) {
			await expect(described.getByRole('combobox', { name })).toHaveAccessibleDescription('Pick one line first.');
		}
		await expect(described.getByRole('combobox', { name: 'Disabled direction' })).toBeDisabled();
		await expect(described.getByRole('combobox', { name: 'Disabled line' })).toBeDisabled();
		await expect(trigger(page, 240, 'en')).not.toHaveAttribute('aria-describedby');
	});
});
