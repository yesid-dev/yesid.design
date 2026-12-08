import { expect, test, type Page } from '@playwright/test';

import { openRoute } from './gallery.js';

// WCAG 1.4.4: each case sets its own viewport and root text size, so one project runs it.
test.beforeEach(({}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'One run sets the width and text size');
});

async function open(page: Page, text: '100%' | '200%', width = 320): Promise<void> {
	await openRoute(page, '/large-text-rows', { width, height: 900 });
	await page.locator('html').evaluate((node, size) => { node.style.fontSize = size; }, text);
	await page.evaluate(() => new Promise<void>((resolve) => {
		requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
	}));
}

/** The words of an element's text that land on more than one line. */
function splitWords(page: Page, selector: string): Promise<string[]> {
	return page.locator(selector).evaluate((node) => {
		const text = node.firstChild as Text;
		const top = (index: number) => {
			const range = document.createRange();
			range.setStart(text, index);
			range.setEnd(text, index + 1);
			return Math.round(range.getBoundingClientRect().top);
		};
		return [...text.data.matchAll(/\S+/g)]
			.filter((match) => top(match.index) !== top(match.index + match[0].length - 1))
			.map((match) => match[0]);
	});
}

async function options(page: Page) {
	await page.getByTestId('line-field').getByRole('button', { name: 'Line' }).click();
	const listbox = page.getByRole('listbox', { name: 'Line' });
	await expect(listbox).toBeVisible();
	return listbox.getByRole('option').evaluateAll((nodes) => nodes.map((node) => {
		const box = node.getBoundingClientRect();
		const parts = [...node.querySelectorAll<HTMLElement>('.combobox-item-label, .combobox-item-sub')];
		return {
			text: node.textContent?.trim(),
			width: Math.round(box.width),
			height: Math.round(box.height),
			clipped: parts.some((part) => part.scrollWidth > part.clientWidth + 1
				|| part.getBoundingClientRect().right > box.right + 0.5),
		};
	}));
}

function plateWidths(page: Page): Promise<number[]> {
	return page.locator('[data-testid^="chip-"] [data-slot="route-plate"]').evaluateAll((nodes) =>
		nodes.map((node) => Math.round(node.getBoundingClientRect().width * 10) / 10));
}

/** Each row's height and, measured from its top, where the label's first line, the meta and the box sit. */
function rows(page: Page) {
	return page.getByTestId('checkbox-rows').getByRole('checkbox').evaluateAll((nodes) => nodes.map((node) => {
		const row = node.getBoundingClientRect();
		const round = (value: number) => Math.round(value * 10) / 10;
		const firstLine = (element: Element | null) => {
			if (!element) return null;
			const range = document.createRange();
			range.selectNodeContents(element);
			const line = range.getClientRects()[0]!;
			return { top: round(line.top - row.top), middle: round(line.top + line.height / 2 - row.top) };
		};
		const content = node.querySelector('.dashboard-checkbox-content')!.getBoundingClientRect();
		const box = node.querySelector('.dashboard-checkbox-box')!.getBoundingClientRect();
		return {
			height: round(row.height),
			overflows: content.top < row.top - 0.5 || content.bottom > row.bottom + 0.5,
			label: firstLine(node.querySelector('.dashboard-checkbox-label'))!,
			meta: firstLine(node.querySelector('.dashboard-checkbox-meta')),
			box: { top: round(box.top - row.top), middle: round(box.top + box.height / 2 - row.top) },
		};
	}));
}

test('searchable combobox options wrap instead of clipping and stay full tap targets', async ({ page }) => {
	for (const text of ['100%', '200%'] as const) {
		await open(page, text);
		const rendered = await options(page);
		for (const option of rendered) {
			expect(option.clipped, `${text} ${option.text}`).toBe(false);
			expect(option.height, `${text} ${option.text}`).toBeGreaterThanOrEqual(44);
		}
		if (text === '100%') {
			// A row with a sublabel keeps its v0.73.4 geometry; a short row grows from 39px to the 44px target.
			expect(rendered.map(({ width, height }) => ({ width, height }))).toEqual([
				{ width: 230, height: 44 },
				expect.objectContaining({ width: 230 }),
				{ width: 230, height: 55 },
			]);
		}
	}
});

test('a fit-content chip leaves room for the route plate floor', async ({ page }) => {
	for (const [text, width, floor] of [['100%', 320, 43.5], ['200%', 640, 87]] as const) {
		await open(page, text, width);
		for (const code of ['1', '24']) {
			expect(await splitWords(page, `[data-testid="chip-${code}"] .chip-name`), `${text} chip ${code}`).toEqual([]);
		}
		const plates = await plateWidths(page);
		expect(plates.slice(0, 2), text).toEqual([floor, floor]);
	}
	// 100% plate geometry matches v0.73.4, and the floor still yields to a narrower container.
	await open(page, '100%');
	expect(await plateWidths(page)).toEqual([43.5, 43.5, 44]);
	const narrow = await page.getByTestId('narrow-plate').evaluate((node) => ({
		box: node.getBoundingClientRect().width,
		plate: node.firstElementChild!.getBoundingClientRect().width,
	}));
	expect(narrow).toEqual({ box: 24, plate: 24 });
});

test('route plates keep their floor in table cells and min-content grids', async ({ page }) => {
	// The nowrap cell and the min-content grid match v0.73.4 at 100%; the 1px shrink-to-fit cell now
	// keeps the 2.9em floor too (v0.73.4 gave it 26px).
	for (const [text, widths] of [['100%', [44, 43.5, 44]], ['200%', [87, 87, 87]]] as const) {
		await open(page, text);
		const plates = await page.evaluate(() => ['cell-nowrap', 'cell-shrink', 'name-grid'].map((id) => {
			const plate = document.querySelector<HTMLElement>(`[data-testid="${id}"] [data-slot="route-plate"]`)!;
			return { width: Math.round(plate.getBoundingClientRect().width * 10) / 10, spills: plate.scrollWidth > plate.clientWidth };
		}));
		expect(plates, text).toEqual(widths.map((width) => ({ width, spills: false })));
	}
});

test('a checkbox row grows with a wrapped label and keeps its box and meta on the first line', async ({ page }) => {
	for (const text of ['100%', '200%'] as const) {
		await open(page, text);
		const rendered = await rows(page);
		for (const [index, row] of rendered.entries()) {
			expect(row.overflows, `${text} row ${index}`).toBe(false);
			expect(Math.abs(row.box.middle - row.label.middle), `${text} row ${index} box`).toBeLessThanOrEqual(1);
			if (row.meta) expect(Math.abs(row.meta.middle - row.label.middle), `${text} row ${index} meta`).toBeLessThanOrEqual(1);
		}
		if (text === '200%') expect(rendered[0]!.height).toBeGreaterThan(56);
		else {
			// A one-line row keeps the v0.73.4 geometry: 44px, the 16px square centred 22px from the top and
			// the label line 14.4px down. Engines round line boxes differently (WebKit gives 14.5), so the
			// label allows half a pixel.
			const [, line] = rendered;
			expect({ height: line!.height, overflows: line!.overflows, box: line!.box.middle }).toEqual({ height: 44, overflows: false, box: 22 });
			expect(Math.abs(line!.label.top - 14.4)).toBeLessThanOrEqual(0.5);
		}
	}
});

test('a consumer class that centres the row centres the checkbox square exactly', async ({ page }) => {
	for (const text of ['100%', '200%'] as const) {
		await open(page, text);
		const chip = await page.getByTestId('centred-chip').getByRole('checkbox').evaluate((node) => {
			const row = node.getBoundingClientRect();
			const box = node.querySelector('.dashboard-checkbox-box')!.getBoundingClientRect();
			return { row: row.top + row.height / 2, box: box.top + box.height / 2, height: row.height };
		});
		if (text === '100%') expect(chip.height).toBe(56);
		// The square is centred in a one-line box, so it has no offset from the row centre.
		expect(Math.abs(chip.box - chip.row), text).toBeLessThanOrEqual(0.5);
	}
});
