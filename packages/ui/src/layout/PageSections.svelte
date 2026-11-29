<!--
  The page's sections (D22). Wrap a page's `PageSection`s, at any depth: every section but the
  last ends with the page's divider, drawn by the kit between two sections, and no
  divider ever sits before the footer. `divider` picks that divider for every registered section
  (`dimension` by default, `hand-drawn` for the owner's 16 November 2026 page default, or `hazard`);
  a change follows through immediately. Wrappers between this element and a section do not matter;
  plain `<section>` elements do not register. Renders a `<div>` with the caller's attributes.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { PageBoundaryStroke, PageDivider } from './page-sections.js';
	import type { ProductFamily } from './product-family.js';

	export interface PageSectionsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
		children: Snippet;
		/** Scopes the product register for this subtree (for example, a marketing page inside an app). */
		family?: ProductFamily;
		/** The divider between sections: `dimension` (default), `hand-drawn` or `hazard`. */
		divider?: PageDivider;
		/**
		 * The hand-drawn boundary's ink: `segmented` (default) or one `continuous` stroke. Its colour
		 * is `--page-boundary-color` (default `--primary`).
		 */
		stroke?: PageBoundaryStroke;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import { createPageSectionsRegistry, providePageSections } from './page-sections.js';
	import { productFamilyContext, provideProductFamily } from './product-family.js';

	let { children, family, divider, stroke = 'segmented', class: className, ...rest }: PageSectionsProps = $props();

	const parentFamily = productFamilyContext();
	const resolvedFamily = $derived(family ?? parentFamily?.());
	provideProductFamily(() => resolvedFamily);
	const resolvedDivider = $derived<PageDivider>(
		divider ?? (resolvedFamily === 'marketing' ? 'hand-drawn' : 'dimension'),
	);

	// The registry reads the props, so a section's boundary follows a change to the parent's choice.
	providePageSections(createPageSectionsRegistry(() => resolvedDivider, () => stroke));
</script>

<div {...rest} class={cn('page-sections', className)} data-slot="page-sections" data-family={family}>
	{@render children()}
</div>
