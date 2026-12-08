<script lang="ts">
	import { RoutePlate } from '@yesid/ui/brand';
	import { Combobox, type ComboboxOption } from '@yesid/ui/combobox';
	import { CheckboxRow } from '@yesid/ui/dashboard';

	const lines: ComboboxOption[] = [
		{ value: '1', label: 'Line 1', search: 'line 1' },
		{
			value: '2',
			label: 'Riverside Heights/Lakeview/North Junction',
			sublabel: 'Riverside Heights/Lakeview/North Junction',
			search: 'riverside lakeview north junction',
		},
		{ value: '3', label: 'Line 3', sublabel: 'Downtown', search: 'line 3 downtown' },
	];
	let express = $state(false);
	let local = $state(true);
	let chip = $state(false);
</script>

<svelte:head>
	<title>yesid.design | Rows at large text</title>
</svelte:head>

<h1>Rows at large text</h1>

<h2>Searchable combobox options</h2>
<div class="field" data-testid="line-field">
	<Combobox options={lines} label="Line" placeholder="Type a line" clearLabel="Clear line"
		emptyLabel="No matching line" fold={(raw) => raw.toLowerCase()} />
</div>

<h2>Route plate in a fit-content chip</h2>
<div class="chips">
	{#each [['1', 'Sherbrooke'], ['24', 'Sherbrooke'], ['105', 'Sherbrooke']] as [code, name] (code)}
		<span class="chip" data-testid={`chip-${code}`}><RoutePlate {code} /><span class="chip-name">{name}</span></span>
	{/each}
</div>
<div class="narrow" data-testid="narrow-plate"><RoutePlate code="1" /></div>

<h2>Route plates in tables and min-content grids</h2>
<table class="plates-table">
	<tbody>
		<tr>
			<td class="nowrap" data-testid="cell-nowrap"><RoutePlate code="105" /></td>
			<td>Downtown via the long river road</td>
		</tr>
	</tbody>
</table>
<table class="plates-table">
	<tbody>
		<tr>
			<td class="shrink" data-testid="cell-shrink"><RoutePlate code="1" /></td>
			<td>Downtown via the long river road</td>
		</tr>
	</tbody>
</table>
<div class="name-grid" data-testid="name-grid"><RoutePlate code="105" /><span>Riverside Heights</span></div>

<h2>Checkbox rows</h2>
<div class="rows" data-testid="checkbox-rows">
	<CheckboxRow bind:checked={express} label="Express and limited-stop service" meta="12" />
	<CheckboxRow bind:checked={local} label="Local" />
</div>
<!-- A consumer class that centres its own chip wins over the row defaults. -->
<div class="rows" data-testid="centred-chip">
	<CheckboxRow bind:checked={chip} label="Out of service" class="centred-chip" />
</div>

<style>
	.field {
		inline-size: 240px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 8px;
	}
	/* A chip sized by its content, as in a chosen-filter list. */
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		inline-size: fit-content;
		max-inline-size: 100%;
		padding: 0.25rem 0.5rem;
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		overflow-wrap: anywhere;
	}
	.chip-name {
		min-inline-size: 0;
	}
	.narrow {
		display: flex;
		inline-size: 24px;
		margin-block: 8px;
	}
	.plates-table {
		inline-size: 100%;
		border-collapse: collapse;
	}
	.plates-table td {
		padding: 4px;
	}
	.nowrap {
		white-space: nowrap;
	}
	/* A shrink-to-fit cell: the column takes only its content's minimum width. */
	.shrink {
		width: 1px;
	}
	.name-grid {
		display: grid;
		grid-template-columns: minmax(min-content, auto) 1fr;
		gap: 8px;
		inline-size: 160px;
		margin-block: 8px;
	}
	:global(.centred-chip) {
		align-items: center;
		min-block-size: 56px;
		padding-block: 0.375rem;
	}
	.rows {
		display: grid;
		inline-size: 240px;
	}
</style>
