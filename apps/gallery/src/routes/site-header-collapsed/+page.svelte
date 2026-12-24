<script lang="ts">
	import { getContext } from 'svelte';
	import type { NavigationLifecycle } from '@yesid/ui/brand';
	import { SiteHeader, type SiteHeaderMenuGroup } from '@yesid/ui/layout';
	import { LABELS, LANGUAGE_LABEL, LANGUAGE_NAMES, LINKS, LOCALES } from '#lib/gallery/site-header-fixture.ts';

	const navigation = getContext<NavigationLifecycle>('gallery-navigation');
	const groups: readonly SiteHeaderMenuGroup[] = [
		{
			label: 'Services',
			mobileCollapse: 'collapsed',
			items: [
				{ href: '/site-header-collapsed#web', label: 'Web & Digital Presence' },
				{ href: '/site-header-collapsed#automation', label: 'Workflow Automation' },
			],
		},
		{
			label: 'Explore',
			items: [
				{ href: '/site-header-collapsed', label: 'Header', current: true },
				{ href: '/listing-frame', label: 'Listing' },
			],
		},
		{
			label: 'More',
			mobileCollapse: 'expanded',
			items: [
				{ href: '/detail-frame', label: 'Detail' },
			],
		},
	];
</script>

<svelte:head>
	<title>yesid.design - collapsed mobile menu groups</title>
</svelte:head>

<SiteHeader
	{navigation}
	home="/site-header-collapsed"
	links={LINKS}
	menuGroups={groups}
	labels={LABELS}
	language={{ locale: 'en', locales: LOCALES, href: (next) => `/site-header-collapsed?lang=${next}`, label: LANGUAGE_LABEL, names: LANGUAGE_NAMES, preserveState: true }}
/>

<main id="main" class="mx-auto max-w-5xl px-6 pb-10" style="padding-top: var(--nav-clearance);">
	<h1 class="font-heading text-display font-bold">Collapsed mobile menu groups</h1>
	<section id="web" class="mt-4"><p>Web &amp; Digital Presence</p></section>
	<section id="automation" class="mt-4"><p>Workflow Automation</p></section>
</main>
