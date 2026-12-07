import { expect, test, type Page } from '@playwright/test';
import { openRoute } from './gallery.js';

test.beforeEach(({}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'tests set their own viewports');
});

function measureClearance(page: Page, selector: string) {
	return page.evaluate((targetSelector) => {
		const target = document.querySelector(targetSelector);
		if (!target) throw new Error(`Missing element: ${targetSelector}`);
		const probe = document.createElement('div');
		probe.style.cssText = 'position: fixed; block-size: var(--nav-clearance); inline-size: var(--nav-extra-clearance, 0px);';
		target.append(probe);
		const rect = probe.getBoundingClientRect();
		const extraRaw = getComputedStyle(target).getPropertyValue('--nav-extra-clearance').trim();
		probe.remove();
		return {
			clearance: Math.round(rect.height),
			extra: Math.round(rect.width),
			extraRaw,
		};
	}, selector);
}

test.describe('Streamed compact network-row clearance', () => {
	for (const { width, expectedClearance } of [
		{ width: 390, expectedClearance: 128 },
		{ width: 768, expectedClearance: 140 },
	]) {
		test(`applies full network clearance on first streamed paint at ${width}px without shifting`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.addInitScript(() => {
				const shifts: { at: number; value: number; prevY: number; currY: number }[] = [];
				Object.assign(window, { __navClearanceShifts: shifts });
				new PerformanceObserver((list) => {
					for (const entry of list.getEntries() as (PerformanceEntry & {
						hadRecentInput?: boolean;
						value: number;
						sources?: { node: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[];
					})[]) {
						if (entry.hadRecentInput) continue;
						for (const source of entry.sources ?? []) {
							const el = source.node instanceof Element ? source.node : source.node?.parentElement;
							if (!el?.closest('[data-testid="article-section"]')) continue;
							shifts.push({
								at: Math.round(entry.startTime),
								value: entry.value,
								prevY: Math.round(source.previousRect.y),
								currY: Math.round(source.currentRect.y),
							});
						}
					}
				}).observe({ type: 'layout-shift', buffered: true });
			});

			let releasePause!: () => void;
			const pauseGate = new Promise<void>((resolve) => {
				releasePause = resolve;
			});

			await page.route(/\/0\.[^/]+\.css$/, async (route) => {
				await new Promise((resolve) => setTimeout(resolve, 150));
				await route.continue();
			});

			await page.route('**/__stream-pause', async (route) => {
				await pauseGate;
				await route.fulfill({ contentType: 'text/javascript', body: 'document.currentScript.remove();' });
			});

			await page.route('**/app-frame/network-paint/fr/article', async (route) => {
				const response = await route.fetch();
				let html = await response.text();
				// Simulate a boot script at the top of <body> resolving :root style before AppFrame parses.
				html = html.replace(
					/<body[^>]*>/,
					'$&<script>getComputedStyle(document.documentElement).fontSize;</script>',
				);
				const splitAt = html.indexOf('<table');
				if (splitAt <= 0) throw new Error('Expected <table> marker in streamed article fixture');
				html = `${html.slice(0, splitAt)}<script src="/__stream-pause"></script>${html.slice(splitAt)}`;
				await route.fulfill({ response, body: html });
			});

			try {
				await page.goto('/app-frame/network-paint/fr/article', { waitUntil: 'commit' });
				await expect(page.locator('[data-slot="article-header"] h1')).toBeVisible();
				await page.evaluate(
					() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
				);

				const mid = await page.evaluate(() => {
					const section = document.querySelector('[data-testid="article-section"]')!;
					const header = document.querySelector('[data-slot="article-header"]')!;
					return {
						readyState: document.readyState,
						sectionY: Math.round(section.getBoundingClientRect().y),
						marginTop: getComputedStyle(header).marginTop,
					};
				});
				expect(mid.readyState).toBe('loading');
				expect(mid.marginTop, 'ArticleHeader negative margin on first streamed paint').toBe(`-${expectedClearance}px`);
				expect(mid.sectionY, 'article section top on first streamed paint').toBe(0);

				releasePause();
				await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
				await page.evaluate(async () => {
					await document.fonts.ready;
					await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
				});

				const settled = await page.evaluate(() => {
					const section = document.querySelector('[data-testid="article-section"]')!;
					const header = document.querySelector('[data-slot="article-header"]')!;
					const shifts = (window as Window & { __navClearanceShifts?: unknown[] }).__navClearanceShifts ?? [];
					return {
						sectionY: Math.round(section.getBoundingClientRect().y),
						marginTop: getComputedStyle(header).marginTop,
						shifts,
					};
				});
				expect(settled.marginTop).toBe(`-${expectedClearance}px`);
				expect(settled.sectionY).toBe(0);
				expect(settled.shifts).toEqual([]);
			} finally {
				releasePause();
			}
		});
	}
});

test('keeps settled clearance identical across widths, text sizes, inset and data-network-below', async ({ page }) => {
	await openRoute(page, '/app-frame/network-paint/en/article', { width: 390, height: 900 });

	const cases = [
		{ width: 320, clearance: 128, extra: 52, below: true },
		{ width: 390, clearance: 128, extra: 52, below: true },
		{ width: 480, clearance: 132, extra: 52, below: true },
		{ width: 768, clearance: 140, extra: 52, below: true },
		{ width: 1024, clearance: 88, extra: 0, below: false },
		{ width: 1280, clearance: 88, extra: 0, below: false },
		{ width: 1440, clearance: 88, extra: 0, below: false },
	];

	const networkSlot = page.locator('[data-slot="site-header-network"]');
	for (const { width, clearance, extra, below } of cases) {
		await page.setViewportSize({ width, height: 900 });
		// Wait for SiteHeader's ResizeObserver (orderNetwork) to sync data-network-below after resize.
		if (below) {
			await expect(networkSlot).toHaveAttribute('data-network-below', '');
		} else {
			await expect(networkSlot).not.toHaveAttribute('data-network-below', '');
		}
		const root = await measureClearance(page, 'body');
		const frame = await measureClearance(page, '[data-slot="app-frame"]');
		expect({ width, ...root }).toMatchObject({ width, clearance, extra });
		expect({ width, ...frame }).toMatchObject({ width, clearance, extra });
	}

	// Inset and text-scaled breakpoint parity at 1280px.
	await page.setViewportSize({ width: 1280, height: 900 });
	await expect(networkSlot).not.toHaveAttribute('data-network-below', '');
	await page.evaluate(() => {
		document.documentElement.style.setProperty('--site-header-inset-end', '320px');
	});
	expect(await measureClearance(page, 'body')).toMatchObject({ clearance: 140, extra: 52 });
	expect(await measureClearance(page, '[data-slot="app-frame"]')).toMatchObject({ clearance: 140, extra: 52 });

	await page.evaluate(() => {
		document.documentElement.style.fontSize = '200%';
	});
	expect(await measureClearance(page, 'body')).toMatchObject({ clearance: 164, extra: 60 });
	expect(await measureClearance(page, '[data-slot="app-frame"]')).toMatchObject({ clearance: 164, extra: 60 });

	// Clear inset/font-size first so desktop returns inline, then narrow the header container so SiteHeader sets [data-network-below].
	await page.evaluate(() => {
		document.documentElement.style.removeProperty('--site-header-inset-end');
		document.documentElement.style.removeProperty('font-size');
	});
	await expect(networkSlot).not.toHaveAttribute('data-network-below', '');
	await page.evaluate(() => {
		(document.querySelector('[data-slot="site-header"]') as HTMLElement).style.width = '900px';
	});
	await expect(networkSlot).toHaveAttribute('data-network-below', '');
	expect(await measureClearance(page, 'body')).toMatchObject({ clearance: 140, extra: 52 });
	expect(await measureClearance(page, '[data-slot="app-frame"]')).toMatchObject({ clearance: 140, extra: 52 });
});

test('adds zero extra clearance when no network slot is rendered', async ({ page }) => {
	for (const { route, container } of [
		{ route: '/app-frame/short-page', container: '[data-slot="app-frame"]' },
		{ route: '/site-header', container: '[data-slot="site-header"]' },
	]) {
		await openRoute(page, route, { width: 390, height: 900 });
		expect(await measureClearance(page, 'body')).toEqual({ clearance: 76, extra: 0, extraRaw: '' });
		expect(await measureClearance(page, container)).toEqual({ clearance: 76, extra: 0, extraRaw: '' });

		await page.setViewportSize({ width: 768, height: 900 });
		expect(await measureClearance(page, 'body')).toEqual({ clearance: 88, extra: 0, extraRaw: '' });
		expect(await measureClearance(page, container)).toEqual({ clearance: 88, extra: 0, extraRaw: '' });
	}
});
