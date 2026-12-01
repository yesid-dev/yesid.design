import { expect, test, type Page } from '@playwright/test';

import { GALLERY_COVERAGE } from '../../src/lib/gallery/coverage.js';
import { openGallery } from './gallery.js';

test.beforeEach(({}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'root gallery authority suite runs once on desktop');
});

function expectedFamilyMarkers(): string[] {
	return [
		...GALLERY_COVERAGE.primitives.map((family) => `primitive:${family}`),
		...GALLERY_COVERAGE.brand.map((family) => `brand:${family}`),
		...GALLERY_COVERAGE.motion.map((family) => `motion:${family}`),
	].sort();
}

test('renders the exact coverage matrix', async ({ page }) => {
	await openGallery(page);
	const families = await page.locator('[data-gallery-family]').evaluateAll((nodes) =>
		[...new Set(nodes.map((node) => node.getAttribute('data-gallery-family')!))].sort(),
	);
	const states = await page.locator('[data-gallery-state]').evaluateAll((nodes) =>
		[...new Set(nodes.map((node) => node.getAttribute('data-gallery-state')!))].sort(),
	);

	expect(families).toEqual(expectedFamilyMarkers());
	expect(states).toEqual([...GALLERY_COVERAGE.states].sort());

	const containment = await page
		.locator('[aria-label="Theme semantics"]')
		.evaluate((section) => ({
			childrenFit: [...section.children].every((child) => {
				const { left, right } = child.getBoundingClientRect();
				return left >= 0 && right <= window.innerWidth;
			}),
			pageFits: document.documentElement.scrollWidth <= window.innerWidth,
		}));
	expect(containment).toEqual({ childrenFit: true, pageFits: true });
});

test('renders both global ripple rings at the pointer coordinates', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await openGallery(page);
	const demo = page.locator('[data-gallery-demo="global-ripple"]');

	await demo.dispatchEvent('pointerdown', { clientX: 124, clientY: 168 });

	const ripples = await page
		.locator('.global-ripple, .global-ripple-inner')
		.evaluateAll((nodes) =>
			nodes.map((node) => {
				const style = getComputedStyle(node);
				return {
					left: style.left,
					top: style.top,
					position: style.position,
					borderTopStyle: style.borderTopStyle,
					animationName: style.animationName,
				};
			}),
		);

	expect(ripples).toHaveLength(2);
	for (const ripple of ripples) {
		expect(ripple).toMatchObject({ left: '124px', top: '168px', position: 'fixed', borderTopStyle: 'solid' });
		expect(ripple.animationName).not.toBe('none');
	}
});

test('spawns no global ripple under reduced motion and follows a live change', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await openGallery(page);
	const demo = page.locator('[data-gallery-demo="global-ripple"]');
	const rings = page.locator('.global-ripple, .global-ripple-inner');

	await demo.dispatchEvent('pointerdown', { clientX: 124, clientY: 168 });
	await expect(rings).toHaveCount(0);

	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await demo.dispatchEvent('pointerdown', { clientX: 124, clientY: 168 });
	await expect(rings).toHaveCount(2);
});

type Interaction = Readonly<{
	name: string;
	run: (page: Page) => Promise<void>;
}>;

const INTERACTIONS: readonly Interaction[] = [
	{
		name: 'collapsible disclosure',
		async run(page) {
			const trigger = page.getByRole('button', { name: 'Maintenance window' });
			await expect(trigger).toHaveAttribute('aria-expanded', 'true');
			await trigger.click();
			await expect(trigger).toHaveAttribute('aria-expanded', 'false');
			await expect(page.getByText('A neutral disclosure owns no persistence')).toBeHidden();
		},
	},
	{
		name: 'combobox keyboard opening and filtered selection',
		async run(page) {
			const family = page.locator('[data-gallery-family="primitive:combobox"]');
			const combobox = family.getByRole('combobox', { name: 'Choisir une vue opérationnelle' });
			await combobox.focus();
			await combobox.press('ArrowDown');
			await expect(page.getByRole('listbox')).toBeVisible();
			await combobox.fill('accessibilite');
			const option = page.getByRole('option', { name: /Accessibilité universelle/ });
			await expect(option).toBeVisible();
			const optionId = await option.getAttribute('id');
			expect(optionId).not.toBeNull();
			await expect(combobox).toHaveAttribute('aria-activedescendant', optionId!);
			await combobox.press('Enter');
			await expect(page.getByRole('listbox')).toBeHidden();
			await expect(combobox).toHaveValue('Accessibilité universelle');
			await expect(family).toContainText('Selected: accessibility');
		},
	},
	{
		name: 'footer caller-owned status refresh',
		async run(page) {
			const family = page.locator('[data-gallery-family="primitive:footer"]');
			const status = family.getByRole('status');
			await expect(status).toHaveText('Status refreshes: 0');
			await family.getByRole('button', { name: 'Refresh status' }).click();
			await expect(status).toHaveText('Status refreshes: 1');
		},
	},
	{
		name: 'input family clear and select',
		async run(page) {
			const family = page.locator('[data-gallery-family="primitive:input"]');
			const input = family.getByRole('textbox', { name: 'Filter label' });
			await expect(input).toHaveValue('Operations');
			await family.getByRole('button', { name: 'Clear filter label' }).click();
			await expect(input).toHaveValue('');
			await family.getByLabel('Region').selectOption('south');
			await expect(family.getByLabel('Region')).toHaveValue('south');
		},
	},
	{
		name: 'scroll-area overflow',
		async run(page) {
			const viewport = page
				.locator('[data-gallery-state="overflow"]')
				.locator('[data-slot="scroll-area-viewport"]');
			await expect
				.poll(() => viewport.evaluate((node) => node.scrollHeight > node.clientHeight))
				.toBe(true);
			await viewport.evaluate((node) => node.scrollTo({ top: node.scrollHeight }));
			await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
		},
	},
	{
		name: 'sheet focus and dismissal',
		async run(page) {
			const trigger = page.getByRole('button', { name: 'Open details' });
			await trigger.click();
			const dialog = page.getByRole('dialog', { name: 'Operational detail' });
			await expect(dialog).toBeVisible();
			expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
			await page.keyboard.press('Escape');
			await expect(dialog).toBeHidden();
			await expect(trigger).toBeFocused();
		},
	},
	{
		name: 'tabs keyboard navigation',
		async run(page) {
			const family = page.locator('[data-gallery-family="primitive:tabs"]');
			const summary = family.getByRole('tab', { name: 'Summary' });
			const details = family.getByRole('tab', { name: 'Details' });
			await summary.focus();
			await summary.press('ArrowRight');
			await expect(details).toBeFocused();
			await expect(details).toHaveAttribute('aria-selected', 'true');
			await expect(family.getByRole('tabpanel')).toContainText('Caller classes still compose.');
		},
	},
];

test('directly exercises every complex public primitive family', async ({ page }) => {
	await openGallery(page);
	for (const interaction of INTERACTIONS) {
		await test.step(interaction.name, () => interaction.run(page));
	}
});

test('a long code line scrolls sideways from the keyboard', async ({ page }) => {
	await openGallery(page);
	const code = page.locator('[data-gallery-family="brand:CodeBlock"] pre').last();
	await code.scrollIntoViewIfNeeded();
	await expect.poll(() => code.evaluate((pre) => pre.scrollWidth > pre.clientWidth)).toBe(true);
	await code.focus();
	await page.keyboard.press('ArrowRight');
	await expect.poll(() => code.evaluate((pre) => pre.scrollLeft)).toBeGreaterThan(0);
});

test('the listing measure caps a column and fits a narrow viewport', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/');
	const measures = page.getByRole('region', { name: 'Measures' }).getByRole('list');
	const listing = measures.getByRole('listitem').filter({ hasText: '--measure-listing: 46rem' });
	await expect(listing).toHaveCSS('width', '736px');

	await page.setViewportSize({ width: 320, height: 640 });
	await expect(listing).toHaveCSS('width', '272px');
});

test('status dots and status tokens stay visible in forced colours', async ({ page }) => {
	await page.emulateMedia({ forcedColors: 'active' });
	await page.goto('/');
	const dots = page.locator('[data-gallery-family="brand:StatusDot"] [data-slot="status-dot"]');
	await expect(dots.first()).toBeVisible();

	const text = await page.evaluate(() => getComputedStyle(document.body).color);
	const backgrounds = await dots.evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor));
	expect(backgrounds.length).toBeGreaterThan(0);
	for (const background of backgrounds) expect(background).toBe(text);

	const tokens = await page.evaluate(() =>
		['early', 'on-time', 'late', 'severe', 'unknown'].map((status) =>
			getComputedStyle(document.documentElement).getPropertyValue(`--dataviz-status-${status}`).trim(),
		),
	);
	expect(tokens).toEqual(['CanvasText', 'CanvasText', 'CanvasText', 'CanvasText', 'CanvasText']);
});
