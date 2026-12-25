<!--
  Shared tactile action-bar group for page and record actions (Copy link, Download, Cite, Print).
  Wraps cleanly across viewports; `layout="even-mobile"` balances four actions into two rows on
  narrow phones without breaking labels inside words.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type ActionBarLayout = 'wrap' | 'even-mobile';

	export interface ActionBarProps {
		/** Accessible group name, supplied by the consumer. */
		label: string;
		/** Narrow-viewport wrapping mode. Defaults to `'wrap'`. */
		layout?: ActionBarLayout;
		children: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import ParsedEnd from '../internal/ParsedEnd.svelte';

	let {
		label,
		layout = 'wrap',
		children,
		class: className,
	}: ActionBarProps = $props();
</script>

<div
	role="group"
	aria-label={label}
	data-slot="action-bar"
	data-layout={layout}
	data-until-parsed="self"
	class={cn('action-bar', layout === 'even-mobile' && 'action-bar--even-mobile', className)}
>
	{@render children()}
	<!-- A button alone in its row fills it, and an icon without its label sits in the button's centre. -->
	<ParsedEnd />
</div>

<style>
	.action-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 0.5rem;
		min-inline-size: 0;
		max-inline-size: 100%;
	}
	@media (width < 40rem) {
		.action-bar--even-mobile > :global(*) {
			flex: 1 1 40%;
			min-inline-size: min(max-content, 100%);
		}
		.action-bar--even-mobile > :global(*:not([data-slot='action-button'])) > :global([data-slot='action-button']),
		.action-bar--even-mobile > :global(*:not([data-slot='copy-button'])) > :global([data-slot='copy-button']) {
			inline-size: 100%;
			flex: 1 1 auto;
		}
	}
</style>
