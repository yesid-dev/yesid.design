<!--
  @component
  Experimental. The house credit line, "Made by yesid.dev", for a product's footer. Place it under
  the product's name in SiteFooter's `brand` snippet; a footer without it shows no credit. The
  words live here, so every product that credits the house says it the same way.
-->
<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';

	export interface MadeByProps extends Omit<HTMLAttributes<HTMLParagraphElement>, 'children'> {
		/** The page's language. The line is written in English and French, and opens the house page in that language. */
		locale: 'en' | 'fr';
	}

	const WORDS = {
		en: { before: 'Made by', link: 'yesid.dev (opens in a new tab)', href: 'https://yesid.dev' },
		fr: { before: 'Fait par', link: 'yesid.dev (s’ouvre dans un nouvel onglet)', href: 'https://yesid.dev/fr' },
	} as const;
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';

	let { locale, class: className, ...rest }: MadeByProps = $props();
</script>

<!-- `rel` has no `noreferrer`: the house site may see which product a visit came from. -->
<p class={cn('made-by', className)} data-slot="made-by" {...rest}>
	{WORDS[locale].before} <a href={WORDS[locale].href} target="_blank" rel="noopener" aria-label={WORDS[locale].link}>yesid.dev</a>
</p>

<style>
	/* :where keeps the defaults overridable by a caller's class. */
	:where(.made-by) {
		margin: 0;
		font-size: 1rem;
		line-height: 1.5;
		color: var(--foreground);
	}
	a {
		display: inline-flex;
		align-items: center;
		min-block-size: var(--size-tap-min);
		min-inline-size: var(--size-tap-min);
		border-radius: var(--radius-sm);
		color: var(--primary);
		text-decoration-line: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 0.2em;
	}
	a:hover {
		text-decoration-thickness: 2px;
	}
	a:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
</style>
