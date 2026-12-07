<script lang="ts">
	import ChartFrame from '../ChartFrame.svelte';
	import ChartLineSeries from '../ChartLineSeries.svelte';
	import type { ChartPlot, ChartPoint } from '../geometry.js';

	let {
		points,
		reference = false,
		xDomain = [0, 24] as const,
		yDomain = [0, 100] as const,
		onPlot,
	}: {
		points: readonly ChartPoint[];
		reference?: boolean;
		xDomain?: readonly [number, number];
		yDomain?: readonly [number, number];
		onPlot?: (plot: ChartPlot) => void;
	} = $props();

	function capture(plot: ChartPlot) {
		onPlot?.(plot);
		return plot;
	}
</script>

<ChartFrame label="Series fixture" {xDomain} {yDomain}>
	{#snippet children(plot)}
		<ChartLineSeries plot={capture(plot)} {points} {reference} />
	{/snippet}
</ChartFrame>
