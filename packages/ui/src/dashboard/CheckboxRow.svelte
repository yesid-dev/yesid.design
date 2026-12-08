<!--
  Accessible 44px filter checkbox row built on `Button` with `role="checkbox"`,
  unified active/focus styling, and optional count/meta text.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	export interface CheckboxRowProps
		extends Omit<HTMLButtonAttributes, 'children' | 'role' | 'aria-checked'> {
		/** Current checked state. Supports `bind:checked`. */
		checked: boolean;
		/** Optional callback invoked with the next checked state when toggled. */
		onCheckedChange?: (checked: boolean) => void;
		/** Visible row label when `children` is omitted. */
		label?: string;
		/** Optional trailing metadata (for example an item count). */
		meta?: string;
		/** Custom row content snippet. */
		children?: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import Button from '../primitives/button/button.svelte';

	let {
		checked = $bindable(false),
		onCheckedChange,
		label,
		meta,
		children,
		disabled = false,
		onclick,
		class: className,
		...restProps
	}: CheckboxRowProps = $props();

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }): void {
		if (disabled) return;
		onclick?.(event);
		if (event.defaultPrevented) return;
		checked = !checked;
		onCheckedChange?.(checked);
	}
</script>

<Button
	variant="ghost"
	size="sm"
	{disabled}
	{...restProps}
	role="checkbox"
	aria-checked={checked}
	data-slot="checkbox-row"
	data-checked={checked ? 'true' : 'false'}
	onclick={handleClick}
	class={cn('dashboard-checkbox-row', className)}
>
	<span class="dashboard-checkbox-content">
		{#if children}
			{@render children()}
		{:else if label}
			<span class="dashboard-checkbox-label">{label}</span>
		{/if}
	</span>
	{#if meta}
		<span class="dashboard-checkbox-meta" data-slot="checkbox-row-meta">{meta}</span>
	{/if}
	<span class="dashboard-checkbox-box" aria-hidden="true"></span>
</Button>

<style>
	/* Wrapped labels grow the row. Items start at the top and the box centres on the first line, so it
	   stays beside the first line however far the label wraps. The block padding centres one line in
	   the 44px floor (2px for the border). :where() keeps this at zero specificity: it still overrides
	   the layered Button utilities, but a consumer class that sets its own alignment or padding wins. */
	:global(:where(.dashboard-checkbox-row)) {
		align-items: flex-start;
		padding-block: max(0.125rem, calc((var(--size-tap-min) - 1lh - 2px) / 2));
	}
	:global(.dashboard-checkbox-row) {
		inline-size: 100%;
		block-size: auto;
		min-block-size: var(--size-tap-min);
		min-inline-size: var(--size-tap-min);
		justify-content: flex-start;
		gap: 0.625rem;
		padding-inline: 0.375rem;
		border-radius: var(--radius-sm);
		color: var(--foreground);
		font-weight: 400;
		text-align: start;
		white-space: normal;
	}
	:global(.dashboard-checkbox-row:hover:not(:disabled)) {
		background: var(--muted);
	}
	:global(.dashboard-checkbox-row:focus-visible) {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
	.dashboard-checkbox-content {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		flex: 1 1 auto;
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}
	.dashboard-checkbox-label {
		min-inline-size: 0;
	}
	.dashboard-checkbox-meta {
		flex: none;
		color: var(--muted-foreground);
		font-family: var(--font-mono);
		font-size: var(--text-caption);
		font-variant-numeric: tabular-nums;
	}
	/* The box is one line tall and draws its square centred inside, so the square sits on the first
	   line of a start-aligned row and exactly in the middle of a row a consumer centres. */
	.dashboard-checkbox-box {
		flex: none;
		display: grid;
		place-items: center;
		inline-size: 1rem;
		block-size: 1lh;
	}
	.dashboard-checkbox-box::before {
		content: '';
		inline-size: 1rem;
		block-size: 1rem;
		box-sizing: border-box;
		border: 1px solid var(--muted-foreground);
		border-radius: var(--radius-sm);
		background: transparent;
		transition:
			background-color var(--duration-fast) var(--ease-default),
			border-color var(--duration-fast) var(--ease-default);
	}
	:global(.dashboard-checkbox-row[aria-checked='true']) .dashboard-checkbox-box::before {
		background: var(--primary);
		border-color: var(--primary);
		box-shadow: inset 0 0 0 3px var(--card);
	}
	@media (prefers-reduced-motion: reduce) {
		.dashboard-checkbox-box::before {
			transition: none;
		}
	}
	@media (forced-colors: active) {
		:global(.dashboard-checkbox-row[aria-checked='true']) .dashboard-checkbox-box::before {
			background: Highlight;
			border-color: Highlight;
			box-shadow: inset 0 0 0 3px Canvas;
		}
	}
</style>
