<script lang="ts" module>
	import type { ChartDetailReading } from './ChartDetails.svelte';
	import type { HourGridProps } from './HourGrid.svelte';

	/** Ordered levels run from the best measured reading (0) to the worst (4). */
	export const SEVERITY_LEVELS = [0, 1, 2, 3, 4] as const;

	export type SeverityLevel = (typeof SEVERITY_LEVELS)[number];

	export function severityStep(level: SeverityLevel): { fill: string; ink: string } {
		return {
			fill: `var(--chart-severity-${level})`,
			ink: `var(--chart-severity-ink-${level}, var(--chart-severity-ink))`,
		};
	}

	export interface SeverityHourGridProps extends HourGridProps {
		/** Optional interactive datum readings bound to each grid cell for hover, keyboard, and touch inspection. */
		readings?: readonly ChartDetailReading[];
		/** Optional helper text shown below the grid only while it overflows horizontally. */
		scrollCue?: string;
		/** Optional continuous gradient ramp bar rendered above the grid. Defaults to `false`. */
		showRamp?: boolean;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import { observeSize } from '../internal/observe-size.js';
	import ChartDetails from './ChartDetails.svelte';
	import HourGrid from './HourGrid.svelte';

	let {
		readings,
		scrollCue,
		showRamp = false,
		class: className,
		...hourGridProps
	}: SeverityHourGridProps = $props();

	let scrolls = $state(false);

	function measureScroll(root: HTMLElement): { destroy: () => void } | undefined {
		if (!scrollCue) return;
		const table = root.querySelector('table');
		const frame = table?.parentElement;
		if (!table || !frame) return;
		const check = () => {
			scrolls = frame.scrollWidth > frame.clientWidth + 1;
		};
		const stopFrame = observeSize(frame, check);
		const stopTable = observeSize(table, check);
		return {
			destroy() {
				stopFrame();
				stopTable();
			},
		};
	}
</script>

<div
	class={cn('severity-hour-grid min-w-0', className)}
	data-slot="severity-hour-grid"
	use:measureScroll
>
	{#if showRamp}
		<div class="severity-ramp mb-2" data-slot="severity-ramp" aria-hidden="true"></div>
	{/if}
	{#if readings && readings.length > 0}
		<ChartDetails label={hourGridProps.label} {readings} targets="tbody td">
			<HourGrid {...hourGridProps} />
		</ChartDetails>
	{:else}
		<HourGrid {...hourGridProps} />
	{/if}
	{#if scrollCue && scrolls}
		<p class="severity-scroll-cue" data-slot="grid-scroll-cue">{scrollCue}</p>
	{/if}
</div>

<style>
	/* Maps HourGrid's neutral heatmap slots onto the ordered five-step severity scale.
	   Matches severity-scale.css so the component works both standalone and with theme overrides. */
	.severity-hour-grid {
		--dataviz-heatmap-neutral-0: var(--chart-severity-0, var(--dataviz-heatmap-0));
		--dataviz-heatmap-neutral-1: var(--chart-severity-1, var(--dataviz-heatmap-1));
		--dataviz-heatmap-neutral-2: var(--chart-severity-2, var(--dataviz-heatmap-2));
		--dataviz-heatmap-neutral-3: var(--chart-severity-3, var(--dataviz-heatmap-3));
		--dataviz-heatmap-neutral-4: var(--chart-severity-4, var(--dataviz-heatmap-4));
		--dataviz-heatmap-neutral-ink-0: var(
			--chart-severity-ink-0,
			var(--chart-severity-ink, var(--foreground))
		);
		--dataviz-heatmap-neutral-ink-1: var(
			--chart-severity-ink-1,
			var(--chart-severity-ink, var(--foreground))
		);
		--dataviz-heatmap-neutral-ink-2: var(
			--chart-severity-ink-2,
			var(--chart-severity-ink, var(--accent-foreground))
		);
		--dataviz-heatmap-neutral-ink-3: var(
			--chart-severity-ink-3,
			var(--chart-severity-ink, var(--accent-foreground))
		);
		--dataviz-heatmap-neutral-ink-4: var(
			--chart-severity-ink-4,
			var(--chart-severity-ink, var(--reflective))
		);
	}

	.severity-hour-grid :global([data-slot='hour-grid'] [data-level]) {
		border-color: var(--chart-severity-grid-edge, var(--border));
	}

	.severity-hour-grid :global([data-slot='hour-grid'] ul[role='list'] [data-level]) {
		min-block-size: 1rem;
	}

	.severity-ramp {
		--severity-stops:
			var(--chart-severity-0, var(--dataviz-heatmap-0)),
			var(--chart-severity-1, var(--dataviz-heatmap-1)),
			var(--chart-severity-2, var(--dataviz-heatmap-2)),
			var(--chart-severity-3, var(--dataviz-heatmap-3)),
			var(--chart-severity-4, var(--dataviz-heatmap-4));
		block-size: 0.375rem;
		border-radius: var(--radius-sm);
		background-image: linear-gradient(90deg, var(--severity-stops));
	}

	@supports (background-image: linear-gradient(90deg in oklab, transparent, currentColor)) {
		.severity-ramp {
			background-image: linear-gradient(90deg in oklab, var(--severity-stops));
		}
	}

	.severity-scroll-cue {
		margin-block: 0.5rem 0;
		font-size: var(--text-small);
		color: var(--muted-foreground);
	}

	@media (forced-colors: active) {
		.severity-hour-grid {
			--dataviz-heatmap-neutral-0: CanvasText;
			--dataviz-heatmap-neutral-1: CanvasText;
			--dataviz-heatmap-neutral-2: CanvasText;
			--dataviz-heatmap-neutral-3: CanvasText;
			--dataviz-heatmap-neutral-4: CanvasText;
			--dataviz-heatmap-neutral-ink-0: Canvas;
			--dataviz-heatmap-neutral-ink-1: Canvas;
			--dataviz-heatmap-neutral-ink-2: Canvas;
			--dataviz-heatmap-neutral-ink-3: Canvas;
			--dataviz-heatmap-neutral-ink-4: Canvas;
		}

		.severity-ramp {
			display: none;
		}
	}
</style>
