<script lang="ts">
	import { Combobox, type ComboboxSelectOption } from '@yesid/ui/combobox';

	const english: ComboboxSelectOption[] = [
		{ value: 'both', label: 'Both directions' },
		{ value: '0', label: 'Northbound' },
		{ value: '1', label: 'Southbound' },
	];
	const french: ComboboxSelectOption[] = [
		{ value: 'both', label: 'Les deux sens' },
		{ value: '0', label: 'Vers le nord' },
		{ value: '1', label: 'Vers le sud' },
	];
	// Field widths at a 320px viewport: at 200% text, 240px fits the longest word and 148px does not.
	const widths = [240, 148] as const;
</script>

<svelte:head>
	<title>yesid.design | Select-only combobox wrapping</title>
</svelte:head>

<h1>Select-only combobox wrapping</h1>
{#each widths as width (width)}
	<div class="field" style:inline-size={`${width}px`} data-testid={`select-wrap-${width}`}>
		<div lang="en" data-testid={`select-wrap-${width}-en`}>
			<Combobox searchable={false} clearable={false} label={`Direction ${width}`}
				placeholder="Choose a direction" options={english} value="both" />
		</div>
		<div lang="fr" data-testid={`select-wrap-${width}-fr`}>
			<Combobox searchable={false} clearable={false} label={`Sens ${width}`}
				placeholder="Choisir un sens" options={french} value="both" />
		</div>
	</div>
{/each}

<h2>Described fields</h2>
<div class="field" style:inline-size="240px" data-testid="described">
	<p id="direction-hint">Pick one line first.</p>
	<Combobox searchable={false} disabled describedBy="direction-hint" label="Disabled direction"
		placeholder="Choose a direction" options={english} value={null} />
	<Combobox searchable={false} clearable={false} describedBy="direction-hint" label="Described direction"
		placeholder="Choose a direction" options={english} value="both" />
	<Combobox disabled describedBy="direction-hint" label="Disabled line" placeholder="Type a line"
		clearLabel="Clear line" emptyLabel="No matching line" fold={(raw) => raw.toLowerCase()}
		options={[{ value: '1', label: 'Line 1', search: 'line 1' }]} />
</div>

<style>
	.field {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 8px;
		margin-block-end: 16px;
	}
</style>
