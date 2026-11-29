<!--
  The app root: adopts the pre-paint theme, keeps <html lang> on the page's
  language and owns the Lenis lifecycle. Renders no element of its own.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ProductFamily } from './product-family.js';

	/** Selectors for an element scroller, resolved on mount. Omit to scroll the window. */
	export interface SiteRootScroller {
		readonly wrapper: string;
		readonly content: string;
	}

	export interface SiteRootProps {
		children: Snippet;
		/**
		 * Product visual register for descendant frames and chrome.
		 * `marketing`: expressive, hand-drawn dividers, street footer edge, mono chrome defaults.
		 * `app`: quiet reading/data register, straight dividers, body-font chrome defaults.
		 * Omit to preserve every module's standalone default. Explicit per-module props always win.
		 */
		family?: ProductFamily;
		smoothScroll?: boolean;
		scroller?: SiteRootScroller;
		/** The page's language. The server fills `<html lang>`; this keeps it current after client navigation. */
		lang?: string;
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { destroyLenis, initLenis } from '@yesid/motion/utils/lenis';
	import { theme } from '../state/theme.svelte.js';
	import { provideProductFamily } from './product-family.js';

	let { children, family, smoothScroll = true, scroller, lang }: SiteRootProps = $props();

	provideProductFamily(() => family);

	$effect(() => {
		if (lang) document.documentElement.lang = lang;
	});

	$effect(() => {
		if (family === undefined) return;
		const root = document.documentElement;
		const previous = root.dataset.family;
		root.dataset.family = family;
		return () => {
			if (previous === undefined) delete root.dataset.family;
			else root.dataset.family = previous;
		};
	});

	function resolveScroller(): { wrapper: HTMLElement; content: HTMLElement } | undefined {
		if (!scroller) return undefined;
		const wrapper = document.querySelector<HTMLElement>(scroller.wrapper);
		const content = document.querySelector<HTMLElement>(scroller.content);
		if (!wrapper || !content) throw new Error(`SiteRoot scroller not found: ${scroller.wrapper} / ${scroller.content}`);
		return { wrapper, content };
	}

	onMount(() => {
		theme.init();
		if (!smoothScroll) return;
		initLenis(resolveScroller());
		return destroyLenis;
	});
</script>

{@render children()}
