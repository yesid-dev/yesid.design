<script lang="ts">
	import { Button } from '@yesid/ui/button';
	import * as Tabs from '@yesid/ui/tabs';
</script>

<svelte:head>
	<title>yesid.design | Wrapping buttons and tab focus</title>
</svelte:head>

<h1>Wrapping buttons and tab focus</h1>

<h2>Wrapping buttons</h2>
<!-- A column sized to its narrowest content, as a toolbar column or a squeezed fit-content group. -->
<div class="narrowest" data-testid="narrowest">
	<Button variant="outline" size="sm" wrap>Express service</Button>
</div>
<div class="row" data-testid="row">
	<Button variant="outline" size="sm" wrap>Express service</Button>
	<Button variant="outline" wrap>Near me</Button>
	<Button variant="outline" wrap data-testid="icon-button">
		<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="currentColor" /></svg>
		Near me
	</Button>
</div>
<!-- Fixed narrow columns: a word wider than the button breaks inside the button. -->
<div class="columns" data-testid="columns">
	<Button variant="outline" wrap>Réinitialiser</Button>
	<Button variant="outline" wrap>Supercalifragilisticexpialidocious</Button>
</div>

<h2>Tabs</h2>
{#each ['default', 'line'] as variant (variant)}
	<Tabs.Root value="map" data-testid={`tabs-${variant}`}>
		<Tabs.List variant={variant as 'default' | 'line'} aria-label={`Views ${variant}`}>
			<Tabs.Trigger value="map">Map</Tabs.Trigger>
			<Tabs.Trigger value="list">List</Tabs.Trigger>
		</Tabs.List>
		<Tabs.Content value="map">Map view</Tabs.Content>
		<Tabs.Content value="list">List view</Tabs.Content>
	</Tabs.Root>
{/each}

<style>
	.narrowest {
		display: grid;
		grid-template-columns: min-content;
		margin-block-end: 16px;
	}
	.columns {
		display: grid;
		grid-template-columns: repeat(2, 117px);
		gap: 8px;
		margin-block-end: 16px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-block-end: 16px;
	}
</style>
