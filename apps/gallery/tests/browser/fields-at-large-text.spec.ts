import { expect, test, type Locator, type Page } from '@playwright/test';

import { openRoute } from './gallery.js';

// Each case sets its own viewport and root text size, so one project runs it.
test.beforeEach(({}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'One run sets the width and text size');
});

async function open(page: Page, text: '100%' | '200%', route = '/fields-at-large-text', width = 390): Promise<void> {
	await openRoute(page, route, { width, height: 900 });
	await page.locator('html').evaluate((node, size) => { node.style.fontSize = size; }, text);
	await page.evaluate(() => new Promise<void>((resolve) => {
		requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
	}));
}

/** The select's padding, its chevron's inset, and whether the chosen value fits its content box. */
function selectGeometry(page: Page) {
	return page.getByTestId('select-field').locator('select').evaluate((node) => {
		const select = node as HTMLSelectElement;
		const style = getComputedStyle(select);
		const box = select.getBoundingClientRect();
		const chevron = select.parentElement!.querySelector('svg')!.getBoundingClientRect();
		const context = document.createElement('canvas').getContext('2d')!;
		context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
		const value = context.measureText(select.selectedOptions[0]!.text).width;
		const room = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
		return {
			start: style.paddingLeft,
			end: style.paddingRight,
			chevronInset: Math.round((box.right - chevron.right) * 10) / 10,
			tapFloor: box.height >= 44,
			fits: value <= room,
		};
	});
}

/** Columns of a joined grid and the label words that land on more than one line. */
function joined(group: Locator) {
	return group.evaluate((node) => {
		const segments = [...node.querySelectorAll<HTMLElement>('[role="radio"]')];
		const lefts = new Set(segments.map((segment) => Math.round(segment.getBoundingClientRect().left)));
		const split: string[] = [];
		for (const segment of segments) {
			const text = [...segment.childNodes].find((child): child is Text => child.nodeType === Node.TEXT_NODE && !!(child as Text).data.trim())!;
			const top = (index: number) => {
				const range = document.createRange();
				range.setStart(text, index);
				range.setEnd(text, index + 1);
				return Math.round(range.getBoundingClientRect().top);
			};
			// A break after a hyphen is a word break, not a split.
			for (const match of text.data.matchAll(/[^\s-]+-?/g)) {
				if (top(match.index) !== top(match.index + match[0].length - 1)) split.push(match[0]);
			}
		}
		const widths = segments.map((segment) => Math.round(segment.getBoundingClientRect().width * 10) / 10);
		return { columns: lefts.size, split, widths, overflow: node.scrollWidth > node.clientWidth };
	});
}

test('a Select keeps its 100% padding in px, so 200% text keeps room for the value', async ({ page }) => {
	await open(page, '100%');
	expect(await selectGeometry(page)).toEqual({ start: '14px', end: '40px', chevronInset: 12, tapFloor: true, fits: true });
	await open(page, '200%');
	expect(await selectGeometry(page)).toEqual(expect.objectContaining({ start: '14px', end: '40px', chevronInset: 12, fits: true }));
});

test('a joined grid keeps a long word whole by dropping to one column', async ({ page }) => {
	await open(page, '100%');
	for (const id of ['joined-rail', 'joined-rail-app']) {
		const grid = await joined(page.getByTestId(id).getByRole('radiogroup'));
		expect(grid.split, id).toEqual([]);
		expect(grid.overflow, id).toBe(false);
	}
	// Where both columns fit their longest word, the two equal columns stay.
	const wide = await joined(page.getByTestId('joined-wide').getByRole('radiogroup'));
	expect(wide).toEqual(expect.objectContaining({ columns: 2, split: [], overflow: false }));
	expect(wide.widths[0]).toBe(wide.widths[1]);
	// Hyphenated names count only up to each hyphen, so the rail keeps two columns.
	const hyphen = await joined(page.getByTestId('joined-hyphen').getByRole('radiogroup'));
	expect(hyphen).toEqual(expect.objectContaining({ columns: 2, split: [], overflow: false }));
});

test('joined grids whose words fit keep their v0.73.4 two equal columns', async ({ page }) => {
	await open(page, '100%', '/segmented-choice');
	for (const fixture of ['en-2', 'en-4', 'fr-2', 'app-en-4']) {
		const group = page.locator(`[data-fixture="${fixture}"] [role="radiogroup"]`);
		const grid = await joined(group);
		const width = await group.evaluate((node) => node.clientWidth);
		expect(grid.columns, fixture).toBe(2);
		expect(grid.split, fixture).toEqual([]);
		// Each column is half the grid less half the 1px gap, as before.
		expect(Math.abs(grid.widths[0]! - (width - 1) / 2), fixture).toBeLessThanOrEqual(0.5);
	}
});
