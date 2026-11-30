<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';

	export interface ChartTooltipRow {
		colorVar?: string;
		label: string;
		value: string;
	}

	export type ChartTooltipSide = 'top' | 'bottom' | 'left' | 'right';

	export interface ChartTooltipProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
		/** Whether the floating tooltip is visible. */
		open: boolean;
		/** Horizontal anchor coordinate as a percentage (0 to 100) of the wrapper width. */
		xPct: number;
		/** Vertical anchor coordinate as a percentage (0 to 100) of the wrapper height. */
		yPct: number;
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

	let {
		open,
		xPct,
		yPct,
		heading,
		rows,
		side = 'top',
		id,
		children,
		class: className,
		...rest
	}: ChartTooltipProps = $props();

	const GAP = 8;
	const EDGE = 8;

	let resolvedSide = $state<ChartTooltipSide>('top');
	let fixedLeft = $state(0);
	let fixedTop = $state(0);
	let placed = $state(false);

	let wrapEl = $state<HTMLDivElement | null>(null);
	let tipEl = $state<HTMLDivElement | null>(null);

	const TRANSFORMS: Record<ChartTooltipSide, string> = {
		top: `translate(-50%, calc(-100% - ${GAP}px))`,
		bottom: `translate(-50%, ${GAP}px)`,
		left: `translate(calc(-100% - ${GAP}px), -50%)`,
		right: `translate(${GAP}px, -50%)`,
	};

	const transform = $derived(TRANSFORMS[resolvedSide]);

	$effect(() => {
		if (!open) {
			resolvedSide = side;
			placed = false;
			return;
		}
		void xPct;
		void yPct;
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

		const anchorX = wb.left + (xPct / 100) * wb.width;
		const anchorY = wb.top + (yPct / 100) * wb.height;

		let next = side;
		if (
			side === 'top' &&
			anchorY - tb.height - GAP < EDGE &&
			anchorY + tb.height + GAP <= vh - EDGE
		) {
			next = 'bottom';
		} else if (
			side === 'bottom' &&
			anchorY + tb.height + GAP > vh - EDGE &&
			anchorY - tb.height - GAP >= EDGE
		) {
			next = 'top';
		} else if (
			side === 'left' &&
			anchorX - tb.width - GAP < EDGE &&
			anchorX + tb.width + GAP <= vw - EDGE
		) {
			next = 'right';
		} else if (
			side === 'right' &&
			anchorX + tb.width + GAP > vw - EDGE &&
			anchorX - tb.width - GAP >= EDGE
		) {
			next = 'left';
		}
		resolvedSide = next;

		let left = anchorX;
		let top = anchorY;
		// Keep the tip inside its card when the card is wide enough, else inside the viewport.
		const card = wrap.closest('[data-slot="card"]')?.getBoundingClientRect();
		const fitsCard = card && card.width - 2 * EDGE >= tb.width;
		const start = Math.max(0, fitsCard ? card.left : 0);
		const end = Math.min(vw, fitsCard ? card.right : vw);

		if (next === 'top' || next === 'bottom') {
			const half = tb.width / 2;
			const minLeft = start + EDGE + half;
			const maxLeft = end - EDGE - half;
			left = maxLeft >= minLeft ? Math.min(Math.max(left, minLeft), maxLeft) : vw / 2;
		} else {
			const minLeft = next === 'right' ? EDGE - GAP : EDGE + tb.width + GAP;
			const maxLeft = next === 'right' ? vw - EDGE - tb.width - GAP : vw - EDGE + GAP;
			left = maxLeft >= minLeft ? Math.min(Math.max(left, minLeft), maxLeft) : left;
			const halfH = tb.height / 2;
			const minTop = EDGE + halfH;
			const maxTop = vh - EDGE - halfH;
			top = maxTop >= minTop ? Math.min(Math.max(top, minTop), maxTop) : vh / 2;
		}

		fixedLeft = left;
		fixedTop = top;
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

<Portal>
	<div
		bind:this={tipEl}
		{id}
		role="tooltip"
		class="chart-tooltip"
		data-slot="chart-tooltip"
		data-side={resolvedSide}
		data-ripple-exempt
		class:chart-tooltip--open={open && placed}
		aria-hidden={!open}
		style:left={`${fixedLeft}px`}
		style:top={`${fixedTop}px`}
		style:transform={transform}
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
