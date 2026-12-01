<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import {
		FilterGroup,
		FilterSection,
		FilterSummary,
		SearchInput,
		filterCountText,
	} from '@yesid/ui/brand';
	import { ListingFrame } from '@yesid/ui/layout';
	import { blueprintScrub } from '@yesid/motion/utils/blueprintScrub';

	const modes = [
		{ key: 'travaux', label: 'Travaux' },
		{ key: 'recherches', label: 'Recherches' },
	];
	const years = [
		{ key: '2025', label: '2025' },
		{ key: '2026', label: '2026' },
	];
	const entries = [
		{ title: 'Étude de capacité', mode: 'recherches', year: '2025' },
		{ title: 'Refonte du tableau de bord', mode: 'travaux', year: '2026' },
		{ title: 'Audit des horaires', mode: 'recherches', year: '2026' },
	];

	let params = $state(new URLSearchParams());
	onMount(() => (params = new URLSearchParams(page.url.searchParams.toString())));
	const reading = $derived(params.get('presentation') === 'reading');
	const spanish = $derived(params.get('lang') === 'es');
	const rule = $derived(params.get('rule') === 'dimension' ? 'dimension' : undefined);

	let query = $state('');
	let mode = $state<string | null>(null);
	let year = $state<string | null>(null);
	const shown = $derived(
		entries.filter(
			(entry) =>
				(!mode || entry.mode === mode) &&
				(!year || entry.year === year) &&
				entry.title.toLowerCase().includes(query.toLowerCase()),
		),
	);

	const countLabel = { singular: '{count} résultat', plural: '{count} résultats' };

	function clearFilters(): void {
		query = '';
		mode = null;
		year = null;
	}
</script>

<svelte:head>
	<title>yesid.design - listing frame</title>
</svelte:head>

{#snippet totals()}
	<dl aria-label="Totaux du catalogue" class="grid grid-cols-2 gap-4 text-small">
		<div>
			<dt class="text-muted-foreground">Travaux</dt>
			<dd class="font-mono">12</dd>
		</div>
		<div>
			<dt class="text-muted-foreground">Recherches</dt>
			<dd class="font-mono">7</dd>
		</div>
	</dl>
{/snippet}

{#snippet blueprint()}
	<div class="blueprint-bg" aria-hidden="true">
		<div class="hero-svg">
			<svg class="size-full" viewBox="0 0 200 100" fill="none" stroke="currentColor" stroke-width="1.5">
				<path d="M 10 80 L 100 20 L 190 80" />
			</svg>
		</div>
		<div class="edge-details">
			<svg class="edge-detail" style="position:absolute;top:0;right:8%;width:10%;height:58%;" viewBox="0 0 40 80" fill="none" stroke="currentColor" stroke-width="1.5">
				<path d="M 20 5 L 20 75" />
			</svg>
		</div>
	</div>
{/snippet}

<div class="contents" lang={spanish ? 'es' : 'fr'}>
<ListingFrame
	presentation={reading ? 'reading' : 'expressive'}
	{rule}
	heading={spanish ? 'Responsabilidades e internacionalización: trabajos e investigaciones' : 'Catalogue'}
	clipAtHeader={params.get('clip') !== '0'}
	edgeTitle="Un catalogue de travaux et de recherches"
	subtitle={spanish ? 'Trabajos e investigaciones' : 'Travaux et recherches'}
	description="Exemple de page de liste avec filtres, recherche et résultats."
	filterLabel="Filtres"
	resultCountText={filterCountText(shown.length, countLabel, 'fr')}
	onHeaderMount={reading ? undefined : blueprintScrub}
	aside={params.get('aside') === '0' ? undefined : totals}
	blueprint={reading ? undefined : blueprint}
>

	{#snippet search()}
		<SearchInput bind:value={query} label="Rechercher" placeholder="Rechercher" />
	{/snippet}

	{#snippet filters()}
		<FilterSection>
			<FilterGroup
				label="Type"
				items={modes}
				activeKey={mode}
				allLabel="Tous"
				onSelect={(key) => (mode = key)}
			/>
		</FilterSection>
		<FilterSection>
			<FilterGroup
				label="Année"
				items={years}
				activeKey={year}
				allLabel="Toutes"
				onSelect={(key) => (year = key)}
			/>
		</FilterSection>
	{/snippet}

	<FilterSummary
		count={shown.length}
		{countLabel}
		locale="fr"
		clearLabel="Effacer les filtres"
		onClear={clearFilters}
	/>
	<ul class="grid gap-2">
		{#each shown as entry (entry.title)}
			<li class="rounded-md border border-border p-3 text-small">{entry.title}</li>
		{/each}
	</ul>
</ListingFrame>
</div>
