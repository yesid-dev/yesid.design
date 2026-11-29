import { getContext, setContext } from 'svelte';

/**
 * Product visual register:
 * - `marketing`: expressive, hand-drawn dividers, street footer edge, mono chrome defaults.
 * - `app`: quiet reading and data register, straight dividers, body-font chrome defaults.
 */
export type ProductFamily = 'marketing' | 'app';

const PRODUCT_FAMILY = Symbol('yesid-product-family');

export function provideProductFamily(family: () => ProductFamily | undefined): void {
	try {
		setContext(PRODUCT_FAMILY, family);
	} catch {
		// Node SSR tests run under a browser Svelte condition cannot call client context helpers.
	}
}

export function productFamilyContext(): (() => ProductFamily | undefined) | undefined {
	try {
		return getContext<(() => ProductFamily | undefined) | undefined>(PRODUCT_FAMILY);
	} catch {
		return undefined;
	}
}

export function productFamily(): ProductFamily | undefined {
	return productFamilyContext()?.();
}
