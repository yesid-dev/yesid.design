<!--
  The app root: adopts the pre-paint theme and keeps <html lang> on the page's
  language. Renders no element of its own.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ProductFamily } from './product-family.js';

	export interface SiteRootProps {
		children: Snippet;
		/**
		 * Product visual register for descendant frames and chrome.
		 * `marketing`: expressive, hand-drawn dividers, street footer edge, mono chrome defaults.
		 * `app`: quiet reading/data register, straight dividers, body-font chrome defaults.
		 * Omit to preserve every module's standalone default. Explicit per-module props always win.
		 */
		family?: ProductFamily;
		/** The page's language. The server fills `<html lang>`; this keeps it current after client navigation. */
		lang?: string;
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { theme } from '../state/theme.svelte.js';
	import { provideProductFamily } from './product-family.js';

	let { children, family, lang }: SiteRootProps = $props();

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

	onMount(() => {
		theme.init();
	});
</script>

{@render children()}
