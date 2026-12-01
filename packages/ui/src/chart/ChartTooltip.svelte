<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { FloatingRect, FloatingSide } from '../internal/floating-placement.js';

	export interface ChartTooltipRow {
		colorVar?: string;
		label: string;
		value: string;
	}

	export type ChartTooltipSide = FloatingSide;

	export interface ChartTooltipProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
		/** Whether the floating tooltip is visible. */
		open: boolean;
		/** Horizontal anchor coordinate as a percentage (0 to 100) of the wrapper width. */
		xPct: number;
		/** Vertical anchor coordinate as a percentage (0 to 100) of the wrapper height. */
		yPct: number;
		/** Optional viewport-space bounding box of the hovered datum (bar, cell, marker) so the tooltip clears the whole mark. */
		anchorRect?: FloatingRect | null;
		/** Clearance radius in CSS pixels around `(xPct, yPct)` when `anchorRect` is not provided. Defaults to `10`. */
		anchorRadius?: number;
		/** Minimum gap in CSS pixels between the datum and tooltip edge. Defaults to `12`. */
		gap?: number;
		/** Optional viewport-space obstacle rectangles to avoid. */
		obstacles?: readonly FloatingRect[];
		/** Optional monospace heading shown above the rows. */
		heading?: string;
		/** Ordered key/value rows displayed inside the tooltip. */
		rows: readonly ChartTooltipRow[];
		/** Preferred placement side relative to the anchor point. Defaults to `'top'`. */
		side?: ChartTooltipSide;
		/** Element id referenced by `aria-describedby` on the trigger or chart container. */
		id: string;
		children: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	import { Portal } from 'bits-ui';
	import { cn } from '../cn/index.js';
	import { placeFloatingSurface } from '../internal/floating-placement.js';

	let {
		open,
		xPct,
		yPct,
		anchorRect = null,
		anchorRadius = 10,
		gap = 12,
		obstacles = [],
		heading,
		rows,
		side = 'top',
		id,
		children,
		class: className,
		...rest
	}: ChartTooltipProps = $props();

	const EDGE = 8;

	let resolvedSide = $state<ChartTooltipSide>('top');
	let fixedLeft = $state(0);
	let fixedTop = $state(0);
	let avoidsAnchor = $state(true);
	let placed = $state(false);

	let wrapEl = $state<HTMLDivElement | null>(null);
	let tipEl = $state<HTMLDivElement | null>(null);

	$effect(() => {
		if (!open) {
			resolvedSide = side;
			avoidsAnchor = true;
			placed = false;
			return;
		}
		void xPct;
		void yPct;
		void anchorRect;
		void anchorRadius;
		void gap;
		void obstacles;
		void rows;
		void heading;

		const wrap = wrapEl;
		const tip = tipEl;
		if (!wrap || !tip) {
			resolvedSide = side;
			return;
		}

		const wb = wrap.getBoundingClientRect();
		const tb = tip.getBoundingClientRect();
		if (wb.width === 0 || wb.height === 0) {
			resolvedSide = side;
			return;
		}

		const vw = typeof window !== 'undefined' ? window.innerWidth : wb.right;
		const vh = typeof window !== 'undefined' ? window.innerHeight : wb.bottom;
		const anchor = anchorRect ?? {
			x: wb.left + (xPct / 100) * wb.width,
			y: wb.top + (yPct / 100) * wb.height,
			radius: anchorRadius,
		};
		const surface = { width: tb.width, height: tb.height };
		const viewportBounds: FloatingRect = { x: 0, y: 0, width: vw, height: vh };

		// Prefer staying within the enclosing card horizontally when a non-overlapping placement fits there.
		const card = wrap.closest('[data-slot="card"]')?.getBoundingClientRect();
		let placement =
			card && card.width - 2 * EDGE >= tb.width
				? placeFloatingSurface({
						anchor,
						surface,
						bounds: {
							x: Math.max(0, card.left),
							y: 0,
							width: Math.min(vw, card.right) - Math.max(0, card.left),
							height: vh,
						},
						preferredSide: side,
						gap,
						edgePadding: EDGE,
						obstacles,
					})
				: null;

		if (!placement || !placement.avoidsAnchor) {
			placement = placeFloatingSurface({
				anchor,
				surface,
				bounds: viewportBounds,
				preferredSide: side,
				gap,
				edgePadding: EDGE,
				obstacles,
			});
		}

		resolvedSide = placement.side;
		fixedLeft = placement.x;
		fixedTop = placement.y;
		avoidsAnchor = placement.avoidsAnchor;
		placed = true;
	});
</script>

<div
	bind:this={wrapEl}
	class={cn('chart-tooltip-wrap', className)}
	data-slot="chart-tooltip-wrap"
	{...rest}
>
	{@render children()}
</div>

{#if open}
	<Portal>
		<div
			bind:this={tipEl}
			{id}
			role="tooltip"
			class="chart-tooltip"
			data-slot="chart-tooltip"
			data-side={resolvedSide}
			data-avoids-anchor={avoidsAnchor ? 'true' : 'false'}
			data-ripple-exempt
			class:chart-tooltip--open={placed}
			aria-hidden="false"
			style:left={`${fixedLeft}px`}
			style:top={`${fixedTop}px`}
		>
			{#if heading}
				<p class="chart-tooltip__heading">{heading}</p>
			{/if}
			{#if rows.length}
				<ul class="chart-tooltip__rows">
					{#each rows as row, index (`${row.label}-${index}`)}
						<li class="chart-tooltip__row">
							{#if row.colorVar}
								<span
									class="chart-tooltip__swatch"
									style:background={row.colorVar}
									aria-hidden="true"
								></span>
							{/if}
							{#if row.label}
								<span class="chart-tooltip__label">{row.label}</span>
							{/if}
							<span class="chart-tooltip__value" class:chart-tooltip__value--solo={!row.label}>
								{row.value}
							</span>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</Portal>
{/if}

<style>
	.chart-tooltip-wrap {
		position: relative;
		min-inline-size: 0;
	}

	.chart-tooltip {
		position: fixed;
		z-index: var(--z-nav);
		pointer-events: none;
		max-inline-size: min(16rem, calc(100vw - 16px));
		padding: 0.375rem 0.5rem;
		background: var(--popover);
		color: var(--popover-foreground);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		box-shadow: var(--shadow-card);
		opacity: 0;
		transition: opacity var(--duration-instant) var(--ease-out);
	}

	.chart-tooltip--open {
		opacity: 1;
	}

	.chart-tooltip__heading {
		margin: 0 0 0.25rem;
		font-family: var(--font-mono);
		font-size: var(--text-micro);
		color: var(--muted-foreground);
	}

	.chart-tooltip__rows {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}

	.chart-tooltip__row {
		display: flex;
		align-items: center;
		gap: 0.375rem;
	}

	.chart-tooltip__swatch {
		flex: none;
		inline-size: 0.5rem;
		block-size: 0.5rem;
		border-radius: var(--radius-sm);
	}

	.chart-tooltip__label {
		font-size: var(--text-caption);
		color: var(--popover-foreground);
	}

	.chart-tooltip__value {
		margin-inline-start: auto;
		padding-inline-start: 0.5rem;
		font-family: var(--font-mono);
		font-variant-numeric: tabular-nums;
		font-size: var(--text-caption);
		color: var(--popover-foreground);
	}

	.chart-tooltip__value--solo {
		margin-inline-start: 0;
		padding-inline-start: 0;
		font-family: var(--font-body);
	}

	@media (prefers-reduced-motion: reduce) {
		.chart-tooltip {
			transition: none;
		}
	}
</style>
