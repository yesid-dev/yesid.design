<script lang="ts">
	import { getContext } from 'svelte';
	import { ProductBrand, type NavigationLifecycle } from '@yesid/ui/brand';
	import { Button } from '@yesid/ui/button';
	import { AnnouncementBanner, AppFrame, ArticleHeader, NetworkPicker, SiteHeader } from '@yesid/ui/layout';
	import { LABELS, LANGUAGE_NAMES, LOCALES } from '#lib/gallery/site-header-fixture.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const navigation = getContext<NavigationLifecycle>('gallery-navigation');
	const french = $derived(data.lang === 'fr');
	const labels = $derived(french ? {
		skipToContent: 'Aller au contenu',
		openMenu: 'Ouvrir le menu',
		closeMenu: 'Fermer le menu',
		menu: 'Menu du site',
		menuFooter: 'Toutes les pages',
		theme: 'Thème sombre',
		nav: 'Navigation principale',
	} : LABELS);
	const links = $derived([
		{ href: '#overview', label: french ? 'Aperçu du réseau' : 'Overview', priority: 2 as const },
		{ href: '#map', label: french ? 'Carte du réseau' : 'Map', priority: 2 as const },
	]);
	const networks = $derived([
		{ id: 'stm', city: french ? 'Montréal' : 'Montreal', name: 'STM', shortCode: 'STM' },
		{ id: 'ott', city: 'Ottawa', name: 'OC Transpo', shortCode: 'OC Transpo' },
	]);
	let selectedNetwork = $state<string>();
	const selected = $derived(selectedNetwork ?? (data.variant === 'long' ? 'ott' : 'stm'));
	const selectedEntry = $derived(networks.find((entry) => entry.id === selected) ?? networks[0]);
	const networkLabel = $derived(data.variant === 'long'
		? `${french ? 'Réseau :' : 'Network:'} ${selectedEntry.city} · ${selectedEntry.name}`
		: french ? 'Réseau' : 'Network');
	let pinned = $state(false);
	const href = (lang: string) => `/app-frame/network-paint/${lang}/${data.variant}`;
</script>

<svelte:head><title>Network header first paint</title></svelte:head>

{#snippet frameControls()}
	<a href="#map">{french ? 'Dernier relevé' : 'Latest report'}</a>
{/snippet}

<AppFrame
	mainLabel={french ? 'Espace de service' : 'Service workspace'}
	controls={data.variant === 'article' ? undefined : frameControls}
>
	{#snippet header()}
		<div class="frame-nav">
			{#if data.variant === 'announcement'}
				<AnnouncementBanner id="service-report" message={french ? 'Relevé du jour' : 'Today’s service report'}
					href="#map" closeLabel={french ? 'Fermer l’annonce' : 'Dismiss announcement'} />
			{/if}
			<SiteHeader {navigation} {labels} home={href(data.lang)} {links}
				linkTiers={{ priority2: 1280, priority3: 1280 }}
				menuItems={[{ href: '#overview', label: french ? 'Lire le rapport' : 'Read the report' }]}
				language={{ locale: data.lang, locales: LOCALES, names: LANGUAGE_NAMES, label: french ? 'Langue' : 'Language', href }}>
				{#snippet brand()}<ProductBrand product="Transit" href={href(data.lang)} houseHref="/" />{/snippet}
				{#snippet search()}
					<input class="search" type="search" aria-label={french ? 'Chercher dans le réseau' : 'Search the network'} />
				{/snippet}
				{#snippet network()}
					<span class="network-choice">
						<NetworkPicker label={networkLabel} {networks} value={selected} onValueChange={(id) => (selectedNetwork = id)} />
					</span>
				{/snippet}
				{#snippet actions()}
					{#if data.variant === 'refresh'}
						<Button type="button" variant="ghost" size="icon-tap" aria-label={french ? 'Actualiser les données' : 'Refresh data'}>
							<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
								<path d="M15 5v4h-4M15 9a6 6 0 1 0-2 4.5" />
							</svg>
						</Button>
					{:else if data.variant === 'long' && pinned}
						<Button type="button" variant="ghost" class="min-h-[44px] whitespace-nowrap">
							{french ? 'Actualiser les données' : 'Refresh data'}
						</Button>
					{/if}
				{/snippet}
			</SiteHeader>
		</div>
	{/snippet}
	{#if data.variant === 'article'}
		<section id="overview" class="report-article" data-testid="article-section">
			<ArticleHeader
				title={french ? 'Comment nous mesurons' : 'How we measure'}
				category={french ? 'Méthode' : 'Method'}
				subtitle={french ? 'Notes sur les relevés publiés et leur fréquence.' : 'Notes on published readings and cadence.'}
				backHref="/"
				backLabel={french ? 'Retour' : 'Back'}
			/>
			<div id="map" class="report">
				<table>
					<thead><tr><th>{french ? 'Heure' : 'Hour'}</th><th>A</th><th>B</th></tr></thead>
					<tbody>
						{#each Array(24) as _, hour (hour)}
							<tr><th scope="row">{String(hour).padStart(2, '0')}:00</th><td>{hour * 13}</td><td>{hour * 9}</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{:else}
		<section class="report">
			<h1 id="overview">{french ? 'Aperçu du réseau' : 'Service overview'}</h1>
			<button class="pin-report" type="button" aria-pressed={pinned} onclick={() => (pinned = !pinned)}>
				{french ? 'Épingler le relevé' : 'Pin report'}
			</button>
			<p id="map">{french ? 'Les derniers relevés du service.' : 'The latest service report.'}</p>
			<table>
				<thead><tr><th>{french ? 'Heure' : 'Hour'}</th><th>STM</th><th>OC Transpo</th></tr></thead>
				<tbody>
					{#each Array(24) as _, hour (hour)}
						<tr><th scope="row">{String(hour).padStart(2, '0')}:00</th><td>{hour * 13}</td><td>{hour * 9}</td></tr>
					{/each}
				</tbody>
			</table>
		</section>
	{/if}
</AppFrame>

<style>
	.frame-nav { display: contents; pointer-events: none; }
	.network-choice { display: contents; }
	@media (min-width: 1024px) { .frame-nav { display: block; } }
	.search { inline-size: clamp(11rem, 22cqi, 20rem); min-block-size: var(--size-tap-min); border: 1px solid var(--border); }
	.report {
		background-image: linear-gradient(var(--border-subtle) 1px, transparent 1px), linear-gradient(90deg, var(--border-subtle) 1px, transparent 1px);
		background-size: 1.5rem 1.5rem;
	}
	.report h1 { padding-inline: var(--space-page-x); }
	.report p { padding-inline: 0.5rem; }
	.pin-report { min-block-size: var(--size-tap-min); padding-inline: 0.5rem; }
	table { inline-size: 100%; text-align: start; }
	th, td { padding: 0.5rem var(--space-page-x); border-block-end: 1px solid var(--border); }
</style>
