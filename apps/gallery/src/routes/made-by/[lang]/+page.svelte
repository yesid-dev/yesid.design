<script lang="ts">
	import { MadeBy } from '@yesid/ui/brand';
	import { SiteFooter } from '@yesid/ui/layout';
	import { PRODUCT_COPY } from '#lib/gallery/product-header-fixture.ts';

	let { data } = $props();
	const copy = $derived(PRODUCT_COPY[data.lang]);
	const home = $derived(`/made-by/${data.lang}`);
	const groups = $derived([
		{ label: 'Pages', links: [{ href: `/product-brand/${data.lang}`, label: 'ProductBrand' }] },
	]);
</script>

<svelte:head>
	<title>yesid.design | MadeBy</title>
</svelte:head>

<main id="main" lang={data.lang} class="mx-auto max-w-5xl px-6 py-10">
	<h1 class="font-heading text-display font-bold">MadeBy</h1>
	<p class="mt-4 max-w-prose text-reading lg:text-reading-desktop leading-[1.7] text-muted-foreground" lang="en">
		Experimental. The house credit line under a product's name, through SiteFooter's
		<code>brand</code> snippet. A footer without it shows no credit.
	</p>
</main>

<div lang={data.lang}>
	<SiteFooter tagline={copy.tagline} {groups}>
		{#snippet brand()}
			<a class="inline-flex min-h-[var(--size-tap-min)] items-center font-heading text-title font-bold" href={home}>Product</a>
			<MadeBy locale={data.lang} />
		{/snippet}
	</SiteFooter>
</div>
