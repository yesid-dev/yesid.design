import { expect, test, type Locator, type Page } from '@playwright/test';

import { openRoute } from './gallery.js';

/** The words of a button label that land on more than one line. */
function splitWords(button: Locator): Promise<string[]> {
	return button.evaluate((node) => {
		const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
			acceptNode: (child) => ((child as Text).data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
		});
		const text = walker.nextNode() as Text;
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

async function open(page: Page): Promise<void> {
	await openRoute(page, '/wrap-and-focus', { width: 390, height: 900 });
}

test.describe('wrapping Button', () => {
	test.beforeEach(({}, testInfo) => {
		test.skip(testInfo.project.name !== 'desktop', 'One run sets the width and text size');
	});

	test('breaks a label only between words, even in a column sized to its narrowest content', async ({ page }) => {
		await open(page);
		for (const text of ['100%', '200%']) {
			await page.locator('html').evaluate((node, size) => { node.style.fontSize = size; }, text);
			const button = page.getByTestId('narrowest').getByRole('button');
			expect(await splitWords(button), text).toEqual([]);
			expect(await button.evaluate((node) => node.scrollWidth <= node.clientWidth), text).toBe(true);
		}
	});

	test('breaks a word wider than a fixed button inside the button', async ({ page }) => {
		await open(page);
		for (const text of ['100%', '200%']) {
			await page.locator('html').evaluate((node, size) => { node.style.fontSize = size; }, text);
			for (const button of await page.getByTestId('columns').getByRole('button').all()) {
				const fit = await button.evaluate((node) => ({
					inside: node.scrollWidth <= node.clientWidth,
					width: Math.round(node.getBoundingClientRect().width),
				}));
				expect(fit, `${text} ${await button.innerText()}`).toEqual({ inside: true, width: 117 });
			}
		}
	});

	test('keeps the v0.73.4 geometry where the label fits, with or without an icon', async ({ page }) => {
		await open(page);
		// Font metrics differ by platform, so compare each button with itself in v0.73.4's markup and
		// overflow-wrap: the label's nodes moved back out of the span, as direct children of the button.
		const results = await page.getByTestId('row').getByRole('button').evaluateAll((nodes) =>
			nodes.map((node) => {
				const element = node as HTMLElement;
				const measure = () => JSON.stringify(
					[element, ...element.querySelectorAll('svg')].map((part) => part.getBoundingClientRect()),
				);
				const now = measure();
				const label = element.querySelector('[data-slot="button-label"]')!;
				const display = getComputedStyle(label).display;
				label.replaceWith(...label.childNodes);
				element.style.overflowWrap = 'anywhere';
				const before = measure();
				return { now, before, display, height: element.getBoundingClientRect().height };
			}));
		expect(results.map(({ display }) => display)).toEqual(['block', 'block', 'contents']);
		for (const result of results) {
			expect(result.now).toBe(result.before);
			expect(result.height).toBe(44);
		}
	});
});

test.describe('TabsTrigger keyboard focus', { tag: '@theme' }, () => {
	for (const variant of ['default', 'line']) {
		test(`a ${variant} tab shows the kit focus ring and keeps its box`, async ({ page }) => {
			await open(page);
			const list = page.getByRole('tablist', { name: `Views ${variant}` });
			const map = list.getByRole('tab', { name: 'Map' });
			const before = await map.boundingBox();
			await map.evaluate((element) => {
				const start = document.createElement('span');
				start.tabIndex = -1;
				element.before(start);
				start.focus({ preventScroll: true });
				start.remove();
			});
			await page.keyboard.press('Tab');
			await expect(map).toBeFocused();
			await expect(map).toHaveCSS('outline-style', 'solid');
			await expect(map).toHaveCSS('outline-width', '2px');
			await expect(map).toHaveCSS('outline-offset', '2px');
			// transition-colors eases the outline colour in, so wait for it to settle on the ring token.
			await expect.poll(() => map.evaluate((element) => {
				const probe = document.createElement('span');
				probe.style.color = 'var(--ring)';
				element.append(probe);
				const ring = getComputedStyle(probe).color;
				probe.remove();
				return getComputedStyle(element).outlineColor === ring;
			})).toBe(true);
			expect(await map.boundingBox()).toEqual(before);

			await page.emulateMedia({ forcedColors: 'active' });
			await expect(map).toHaveCSS('outline-style', 'solid');
			await expect(map).toHaveCSS('outline-width', '2px');
		});
	}
});
