<script lang="ts">
	import { HourGrid, RangeMark, type HourGridCell } from '@yesid/ui/chart';
	import { Card } from '@yesid/ui/card';

	const columns = Array.from({ length: 8 }, (_, i) => ({ id: String(i + 6), label: `${i + 6}:00` }));
	const measured = (day: string, hour: string, level: NonNullable<HourGridCell['level']>): HourGridCell => ({
		text: String(level), level, name: `${day}, ${hour}, ${level} late departures`,
	});
	const hours = [
		{ id: 'mon', label: 'Monday', cells: columns.map(({ label }, i) => measured('Monday', label, i % 5 as NonNullable<HourGridCell['level']>)) },
		{
			id: 'tue', label: 'Tuesday', cells: columns.map(({ label }, i): HourGridCell => {
				if (i === 0) return { text: 'Few', level: null, state: 'few', name: 'Tuesday, 6:00, too few trips' };
				if (i === 1) return { text: 'None', level: null, state: 'none', name: 'Tuesday, 7:00, no service' };
				if (i === 2) return { text: '-', level: null, name: 'Tuesday, 8:00, no measurement' };
				return measured('Tuesday', label, 1);
			}),
		},
	];
</script>

<svelte:head><title>Service charts · yesid.design</title></svelte:head>

<main class="chart-examples">
	<h1>Service charts</h1>
	<section>
		<h2>Departures by hour</h2>
		<Card edge="neutral" textSize="inherit" class="p-3" data-testid="hour-grid-card">
			<HourGrid label="Late departures by hour" {columns} rows={hours}
				scale={{ label: 'Delay scale', steps: ['0 late', '1 late', '2 late', '3 late', '4 late'] }}
				stateLabels={{ few: 'Too few trips', none: 'No service', unmeasured: 'No measurement' }} />
		</Card>
		<p><a class="inline-flex min-h-[var(--size-tap-min)] items-center text-primary underline" href="/chart-parts/hour-grid">24-hour grid example</a></p>
	</section>
	<section>
		<h2>Estimated wait</h2>
		<RangeMark label="Estimated wait 12 minutes, between 9 and 15" low={9} high={15} value={12} domain={[0, 20]}
			reference={{ value: 10, label: 'Network wait is 10 minutes' }} caption="9 to 15 minutes" />
		<p>Too few observations for a weekend estimate.</p>
	</section>
</main>

<style>
	.chart-examples {
		display: grid;
		gap: 1.5rem;
		inline-size: min(100%, 48rem);
		margin-inline: auto;
		padding: 1rem;
		overflow-wrap: anywhere;
	}
	section { min-inline-size: 0; }
	h1 { font-size: var(--text-title); }
	h2 { margin-block-end: 0.75rem; font-size: var(--text-heading); }
	p { margin-block-start: 0.75rem; }
</style>
