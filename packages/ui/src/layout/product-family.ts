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

/**
 * Inherits the nearest ancestor's `ProductFamily` context, optionally overriding it with a local
 * getter and re-providing the resolved family to descendants.
 */
export function inheritProductFamily(
	local?: () => ProductFamily | undefined,
): () => ProductFamily | undefined {
	const parent = productFamilyContext();
	const resolve = local ? () => local() ?? parent?.() : () => parent?.();
	if (local) provideProductFamily(resolve);
	return resolve;
}
