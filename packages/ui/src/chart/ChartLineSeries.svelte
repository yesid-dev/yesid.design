<script lang="ts" module>
	import type { ChartPlot, ChartPoint } from './geometry.js';

	export interface ChartLineSeriesProps {
		plot: ChartPlot;
		points: readonly ChartPoint[];
		/** Distinguishes a comparison line by dashes and muted ink. */
		reference?: boolean;
	}

	const REFERENCE_TICK_HALF = 7;

	function segments(points: readonly ChartPoint[], plot: ChartPlot) {
		const rawRuns: { x: number; y: number }[][] = [];
		const markers: { x: number; y: number }[] = [];
		let current: { x: number; y: number }[] | undefined;
		for (const point of points) {
			if (point.y === null || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
				current = undefined;
				continue;
			}
			if (!current) {
				current = [];
				rawRuns.push(current);
			}
			const coord = { x: plot.x(point.x), y: plot.y(point.y) };
			current.push(coord);
			markers.push(coord);
		}
		const runs: string[][] = [];
		const singletons: { x1: number; x2: number; y: number }[] = [];
		for (const run of rawRuns) {
			if (run.length >= 2) {
				runs.push(run.map(({ x, y }) => `${x},${y}`));
			} else if (run.length === 1) {
				const { x, y } = run[0]!;
				singletons.push({
					x1: Math.max(plot.left, x - REFERENCE_TICK_HALF),
					x2: Math.min(plot.right, x + REFERENCE_TICK_HALF),
					y,
				});
			}
		}
		return { runs, markers, singletons };
	}
</script>

<script lang="ts">
	let { plot, points, reference = false }: ChartLineSeriesProps = $props();
	const series = $derived(segments(points, plot));
</script>

<g data-slot="chart-line-series" data-reference={reference || undefined} clip-path="url(#{plot.clipId})">
	{#each series.runs as run}
		<polyline points={run.join(' ')} />
	{/each}
	{#if reference}
		{#each series.singletons as tick}
			<line data-slot="chart-reference-tick" x1={tick.x1} y1={tick.y} x2={tick.x2} y2={tick.y} />
		{/each}
	{:else}
		{#each series.markers as point}
			<circle cx={point.x} cy={point.y} r="2.5" />
		{/each}
	{/if}
</g>

<style>
	polyline,
	line {
		fill: none;
		stroke: var(--foreground);
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	circle { fill: var(--foreground); }
	[data-reference] > :is(polyline, line) {
		stroke: var(--muted-foreground);
		stroke-dasharray: 5 4;
	}
	@media (forced-colors: active) {
		g :is(polyline, line) { stroke: CanvasText; }
		circle { fill: CanvasText; }
	}
</style>
