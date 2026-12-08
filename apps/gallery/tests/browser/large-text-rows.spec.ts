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

function rows(page: Page) {
	return page.getByTestId('checkbox-rows').getByRole('checkbox').evaluateAll((nodes) => nodes.map((node) => {
		const box = node.getBoundingClientRect();
		const content = node.querySelector('.dashboard-checkbox-content')!.getBoundingClientRect();
		return {
			height: Math.round(box.height * 10) / 10,
			overflows: content.top < box.top - 0.5 || content.bottom > box.bottom + 0.5,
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

test('a checkbox row grows with a wrapped label at 200% text and keeps 44px at 100%', async ({ page }) => {
	await open(page, '200%');
	const large = await rows(page);
	expect(large.map(({ overflows }) => overflows)).toEqual([false, false]);
	expect(large[0]!.height).toBeGreaterThan(56);
	await open(page, '100%');
	expect(await rows(page)).toEqual([{ height: 44, overflows: false }, { height: 44, overflows: false }]);
});
