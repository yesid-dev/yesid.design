<script lang="ts">
	import { Combobox } from '../../primitives/combobox/index.js';
	import RefreshButton from '../RefreshButton.svelte';

	let { statusMessage = '' }: { statusMessage?: string } = $props();
	let open = $state(false);
	let value = $state<string | null>(null);

	const options = [
		{ value: 'alpha', label: 'Alpha', search: 'alpha' },
		{ value: 'beta', label: 'Beta', search: 'beta' },
	] as const;
</script>

<RefreshButton
	labels={{ idle: 'LBL_REFRESH', busy: 'LBL_REFRESHING' }}
	{statusMessage}
/>
<Combobox
	{options}
	bind:value
	bind:open
	label="Choose an item"
	clearLabel="Clear item"
	emptyLabel="No matches"
	fold={(raw) => raw.toLowerCase()}
/>
