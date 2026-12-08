<script lang="ts">
	import { Combobox } from '../index.js';
	let { disabled, describedBy }: { disabled?: boolean; describedBy?: string } = $props();
	const options = [{ value: 'north', label: 'Northbound', search: 'northbound' }];
</script>

<Combobox searchable={false} {options} {disabled} {describedBy} label="Direction"
	placeholder="Choose a direction" />
<Combobox {options} {disabled} {describedBy} label="Line" placeholder="Type a line"
	clearLabel="Clear line" emptyLabel="No matching line" fold={(raw) => raw.toLowerCase()} />
<p id="direction-hint">Pick one line first.</p>
