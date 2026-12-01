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
	import './severity-scale.css';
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
	.severity-scroll-cue {
		margin-block: 0.5rem 0;
		font-size: var(--text-small);
		color: var(--muted-foreground);
	}
</style>
