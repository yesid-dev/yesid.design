import { expect, type Locator, type Page } from '@playwright/test';

export const GALLERY_THEMES = ['dark', 'light'] as const;

export type GalleryTheme = (typeof GALLERY_THEMES)[number];

export type Box = { x: number; y: number; width: number; height: number };

export function overlaps(a: Box, b: Box): boolean {
	return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export async function openGallery(page: Page, theme?: GalleryTheme): Promise<void> {
	if (theme) {
		await page.addInitScript((selectedTheme) => {
			localStorage.setItem('theme', selectedTheme);
		}, theme);
	}
	await page.goto('/');
	// Interactive steps need the hydrated page: before it, a tap reaches markup with no handlers.
	await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
	await expect(page).toHaveTitle('yesid.design - brand gallery');
	if (theme) {
		await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
	}
	await expect(page.getByRole('heading', { level: 1, name: 'Brand gallery' })).toBeVisible();
	await page.evaluate(async () => {
		await document.fonts.ready;
		await new Promise<void>((resolve) => {
			requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
		});
	});
}

export async function openRoute(
	page: Page,
	route: string,
	options: { theme?: string; width?: number; height?: number } = {},
): Promise<void> {
	if (options.width !== undefined) {
		await page.setViewportSize({ width: options.width, height: options.height ?? 844 });
	}
	if (options.theme !== undefined) {
		await page.addInitScript((value) => localStorage.setItem('theme', value), options.theme);
	}
	await page.goto(route);
	await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
	if (options.theme !== undefined) {
		await expect(page.locator('html')).toHaveAttribute('data-theme', options.theme);
	}
	await page.evaluate(() => document.fonts.ready);
}

/** Resolves a token to the computed colour the browser would paint, inside the element's theme. */
export async function token(locator: Locator, name: string): Promise<string> {
	return locator.evaluate((element, variable) => {
		const probe = document.createElement('span');
		probe.style.color = `var(${variable})`;
		element.append(probe);
		const color = getComputedStyle(probe).color;
		probe.remove();
		return color;
	}, name);
}

/** Accessible names for a given role in Chromium's own accessibility tree, in document order. */
export async function chromiumNames(page: Page, role: string, filter?: RegExp): Promise<string[]> {
	const cdp = await page.context().newCDPSession(page);
	try {
		const { nodes } = await cdp.send('Accessibility.getFullAXTree');
		const names = nodes
			.filter((node) => !node.ignored && node.role?.value === role)
			.map((node) => String(node.name?.value ?? ''));
		return filter ? names.filter((name) => filter.test(name)) : names;
	} finally {
		await cdp.detach();
	}
}

export async function tabTo(
	page: Page,
	target: Locator,
	{ maxSteps = 40, blurFirst = false }: { maxSteps?: number; blurFirst?: boolean } = {},
): Promise<void> {
	if (blurFirst) {
		await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
	}
	for (let step = 0; step < maxSteps; step += 1) {
		await page.keyboard.press('Tab');
		if (await target.evaluate((element) => element === document.activeElement)) return;
	}
	await expect(target).toBeFocused();
}
