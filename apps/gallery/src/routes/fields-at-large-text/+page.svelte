<script lang="ts">
	import { SegmentedChoice, type SegmentedChoiceOption } from '@yesid/ui/brand';
	import { Select } from '@yesid/ui/input';

	const hours = [
		{ value: '23', label: '11:30 PM' },
		{ value: '0', label: '12:00 AM' },
	];
	const layers: readonly SegmentedChoiceOption[] = [
		{ key: 'speed', label: 'Vitesses' },
		{ key: 'slowdowns', label: 'Ralentissements' },
	];
	const directions: readonly SegmentedChoiceOption[] = [
		{ key: 'north', label: 'Henri-Bourassa' },
		{ key: 'south', label: 'Saint-Laurent' },
	];
	let rail = $state('slowdowns');
	let direction = $state('north');
	let wide = $state('slowdowns');
	let railApp = $state('slowdowns');
</script>

<svelte:head>
	<title>yesid.design | Fields at large text</title>
</svelte:head>

<h1>Fields at large text</h1>

<h2>Select</h2>
<div class="select-field" data-testid="select-field">
	<Select aria-label="From" options={hours} value="23" />
</div>

<h2>Joined grid with a long word</h2>
<div lang="fr">
	<!-- A 244px desktop rail and a wide panel. -->
	<div class="rail" data-testid="joined-rail">
		<SegmentedChoice options={layers} value={rail} label="Couche, rail" variant="joined-grid" onSelect={(key) => (rail = key)} />
	</div>
	<div class="rail" data-family="app" data-testid="joined-rail-app">
		<SegmentedChoice options={layers} value={railApp} label="Couche, rail (app)" variant="joined-grid" onSelect={(key) => (railApp = key)} />
	</div>
	<!-- Hyphenated names may break after the hyphen, so they still fit two columns in the rail. -->
	<div class="rail" data-testid="joined-hyphen">
		<SegmentedChoice options={directions} value={direction} label="Direction, rail" variant="joined-grid" onSelect={(key) => (direction = key)} />
	</div>
	<div class="wide" data-testid="joined-wide">
		<SegmentedChoice options={layers} value={wide} label="Couche, large" variant="joined-grid" onSelect={(key) => (wide = key)} />
	</div>
</div>

<style>
	/* Wide enough for the value at 200% text once the padding stops growing, not before. */
	.select-field {
		inline-size: 200px;
		margin-block-end: 16px;
	}
	.rail {
		inline-size: 244px;
		margin-block-end: 16px;
	}
	.wide {
		inline-size: 340px;
		max-inline-size: 100%;
	}
</style>
