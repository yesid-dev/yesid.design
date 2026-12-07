import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoHorizontalOverflow } from '@yesid/config/playwright';

const path = '/chart-parts';

test.describe('D2 service charts', { tag: '@theme' }, () => {
	test('exposes chart names, reference and missing values', async ({ page }) => {
		await page.goto(path);
		const grid = page.getByRole('table', { name: 'Late departures by hour' });
		await expect(grid.getByRole('columnheader', { name: '6:00' })).toBeVisible();
		await expect(grid.getByRole('rowheader', { name: 'Monday' })).toBeVisible();
		for (const name of [
			'Monday, 6:00, 0 late departures',
			'Tuesday, 6:00, too few trips',
			'Tuesday, 7:00, no service',
			'Tuesday, 8:00, no measurement',
		]) {
			await expect(grid.getByRole('cell', { name })).toHaveAttribute('title', name);
		}
		const range = page.getByRole('img', { name: 'Estimated wait 12 minutes, between 9 and 15' });
		await expect(range).toHaveAccessibleDescription('Network wait is 10 minutes');
		await expect(page.getByText('9 to 15 minutes', { exact: true })).toBeVisible();
		await expectAccessible(page);
	});

	test('a full day fits a reading card and empty legend labels omit the legend', async ({ page }) => {
		await page.goto(`${path}/hour-grid`);
		await page.evaluate(() => document.fonts.ready);
		const card = page.getByTestId('hour-grid-full-day');
		const region = card.getByRole('region', { name: 'Hourly reporting by day' });
		const last = region.getByRole('columnheader', { name: '23h', exact: true });
		const widths = () => region.evaluate((node) => [node.clientWidth, node.scrollWidth]);
		await expect(region.getByRole('columnheader')).toHaveCount(24);
		await expect(card.locator('.legend')).toHaveCount(0);
		const sample = region.locator('.cell[data-state="few"]').first();
		await expect(sample).toHaveCSS('background-image', /repeating-linear-gradient/);
		await expect(sample).toHaveCSS('white-space', 'nowrap');

		for (const width of [1440, 1280]) {
			await page.setViewportSize({ width, height: 850 });
			const [available, content] = await widths();
			expect(available).toBeGreaterThanOrEqual(860);
			expect(content, `24 hours at a ${width}px viewport`).toBe(available);
			const cell = (await last.boundingBox())!;
			const box = (await region.boundingBox())!;
			expect(cell.x + cell.width).toBeLessThanOrEqual(box.x + box.width);
		}
		await region.evaluate((node) => { node.style.inlineSize = '860px'; });
		expect(await widths()).toEqual([860, 860]);
		await page.setViewportSize({ width: 320, height: 850 });
		const [available, content] = await widths();
		expect(content).toBeGreaterThan(available);
		await region.focus();
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => region.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
		await expectNoHorizontalOverflow(page);
	});

	test('HourGrid includes only labelled steps and labelled states present in the grid', async ({ page }) => {
		await page.goto(`${path}/hour-grid`);
		const legend = page.getByTestId('hour-grid-partial-legend').getByRole('list');
		await expect(legend.getByRole('listitem')).toHaveText(['1-4', '5+', 'No service']);
		await expect(legend).not.toHaveAttribute('aria-labelledby');
		await expect(legend.getByRole('listitem').nth(0).locator('span')).toHaveAttribute('data-level', '1');
		await expect(legend.getByRole('listitem').nth(1).locator('span')).toHaveAttribute('data-level', '3');
	});

	test('HourGrid keeps multi-word column headers visually separated at narrow widths', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 850 });
		await page.goto(`${path}/hour-grid`);
		await page.evaluate(() => document.fonts.ready);
		const card = page.getByTestId('hour-grid-multiword-headers');
		const headers = card.locator('thead th');
		const metrics = await headers.evaluateAll((cells) => {
			const range = document.createRange();
			const boxes = cells.map((cell) => {
				range.selectNodeContents(cell);
				const textRect = range.getBoundingClientRect();
				const style = getComputedStyle(cell);
				return {
					text: cell.textContent?.trim() ?? '',
					left: textRect.left,
					right: textRect.right,
					paddingStart: Number.parseFloat(style.paddingInlineStart),
					paddingEnd: Number.parseFloat(style.paddingInlineEnd),
				};
			});
			const gaps = boxes.slice(1).map((next, index) => next.left - boxes[index]!.right);
			return { boxes, minGap: Math.min(...gaps) };
		});
		expect(metrics.boxes[0]!.paddingStart).toBeGreaterThan(0);
		expect(metrics.boxes[0]!.paddingEnd).toBeGreaterThan(0);
		// Adjacent multi-word headers ("Dec 4", "Dec 5") must separate clearly past the 2px border-spacing.
		expect(metrics.minGap).toBeGreaterThanOrEqual(6);
	});

	test('reflows at 320px and scrolls the grid at 200% text', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 850 });
		await page.goto(path);
		await expectNoHorizontalOverflow(page);
		await page.addStyleTag({ content: 'html { font-size: 200%; }' });
		await expectNoHorizontalOverflow(page);
		const grid = page.getByRole('region', { name: 'Late departures by hour' });
		const rowHeader = grid.getByRole('rowheader', { name: 'Monday' });
		const card = page.getByTestId('hour-grid-card');
		const surface = await card.evaluate((element) => getComputedStyle(element).backgroundColor);
		const canvas = await page.locator('html').evaluate((element) => getComputedStyle(element).backgroundColor);
		expect(surface).not.toBe(canvas);
		await expect(rowHeader).toHaveCSS('background-color', surface);
		await grid.focus();
		await expect(grid).toBeFocused();
		const before = (await rowHeader.boundingBox())!.x;
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => grid.evaluate((region) => region.scrollLeft)).toBeGreaterThan(0);
		const after = (await rowHeader.boundingBox())!.x;
		expect(Math.abs(before - after)).toBeLessThanOrEqual(8);
		await expect(rowHeader).toHaveCSS('background-color', surface);
		await expectAccessible(page);
	});

	for (const width of [320, 1440]) {
		test(`chart targets meet the kit tap minimum at ${width}px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 850 });
			await page.goto(path);
			if (width === 320) await page.addStyleTag({ content: 'html { font-size: 200%; }' });
			const grid = page.getByRole('region', { name: 'Late departures by hour' });
			const bounds = await grid.boundingBox();
			expect(bounds?.width).toBeGreaterThanOrEqual(44);
			expect(bounds?.height).toBeGreaterThanOrEqual(44);
		});
	}
});
