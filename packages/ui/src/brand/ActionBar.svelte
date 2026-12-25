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
	class={cn('action-bar', layout === 'even-mobile' && 'action-bar--even-mobile', className)}
>
	{@render children()}
	<span class="action-bar-end" hidden></span>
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
	/* The parser can stop inside the bar while the HTML streams. A button alone in its row fills it,
	   and an icon without its label sits in the button's centre, so what arrives later would move
	   them. Keep the bar invisible until its last element is parsed, but for 3s at most: a response
	   cut inside the bar still shows its buttons. */
	@media screen {
		.action-bar:not(:has(> .action-bar-end)) { animation: action-bar-hold 3s step-end; }
	}
	@keyframes action-bar-hold {
		from { visibility: hidden; }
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
