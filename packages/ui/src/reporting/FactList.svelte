<!--
  Aligned key-value evidence list built around `FactRow` children.
  Uses container queries so narrow cards stack gracefully while wider cards
  align labels and tabular figures across columns.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface FactListProps {
		/** `FactRow` children. */
		children: Snippet;
		/** Draws a leading top separator before the first row. Defaults to `true`. */
		leading?: boolean;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';

	let {
		children,
		leading = true,
		class: className,
	}: FactListProps = $props();
</script>

<dl
	class={cn('facts min-w-0', className)}
	data-slot="fact-list"
	style:--fact-leading={leading ? undefined : 'none'}
>
	{@render children()}
</dl>

<style>
	.facts {
		container: fact-list / inline-size;
		margin: 0;
	}
</style>
