<script lang="ts">
	import ChartFrame from '../ChartFrame.svelte';
	import ChartLineSeries from '../ChartLineSeries.svelte';
	import type { ChartPoint } from '../geometry.js';

	let {
		points,
		reference = false,
		xDomain = [0, 24] as const,
		yDomain = [0, 100] as const,
	}: {
		points: readonly ChartPoint[];
		reference?: boolean;
		xDomain?: readonly [number, number];
		yDomain?: readonly [number, number];
	} = $props();
</script>

<ChartFrame label="Series fixture" {xDomain} {yDomain}>
	{#snippet children(plot)}
		<ChartLineSeries {plot} {points} {reference} />
	{/snippet}
</ChartFrame>
