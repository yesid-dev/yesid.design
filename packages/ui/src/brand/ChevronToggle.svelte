<!--
  ChevronToggle - rotatable stroked expand/collapse chevron matching Lucide ChevronDown /
  ChevronRight across SiteHeader, Combobox, DateRangePicker, NetworkPicker, and MapLegend.
  Decorative (aria-hidden) - pair with an aria-expanded control on the parent.
-->
<script lang="ts">
	import { cn } from '../cn/index.js';
	import type { SVGAttributes } from 'svelte/elements';

	export type ChevronToggleProps = Omit<SVGAttributes<SVGSVGElement>, 'children' | 'class'> & {
		/** Whether the toggle is in open/expanded state */
		open: boolean;
		/** Chevron size */
		size?: 'sm' | 'md';
		/** Base resting direction: `right` rotates 90deg down when open; `down` flips 180deg up when open. */
		direction?: 'right' | 'down';
		class?: string;
	};

	let {
		open,
		size = 'md',
		direction = 'right',
		class: className,
		...restProps
	}: ChevronToggleProps = $props();

	const sizeClass = { sm: 'size-4', md: 'size-5' } as const;
</script>

<svg
	class={cn(
		'chevron',
		sizeClass[size],
		'shrink-0 text-[var(--muted-foreground)] transition-transform',
		direction === 'right' ? 'chevron-right' : 'chevron-down',
		className,
	)}
	data-slot="chevron-toggle"
	data-state={open ? 'open' : 'closed'}
	data-direction={direction}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	{...restProps}
	aria-hidden="true"
>
	{#if direction === 'down'}
		<path d="m6 9 6 6 6-6" />
	{:else}
		<path d="m9 18 6-6-6-6" />
	{/if}
</svg>

<style>
	.chevron {
		transition:
			transform var(--duration-normal) var(--ease-default),
			color var(--duration-fast) var(--ease-default);
	}

	.chevron-right[data-state='open'] {
		transform: rotate(90deg);
	}

	.chevron-down[data-state='open'] {
		transform: rotate(180deg);
	}

	@media (prefers-reduced-motion: reduce) {
		.chevron {
			transition: none;
		}
	}
</style>
