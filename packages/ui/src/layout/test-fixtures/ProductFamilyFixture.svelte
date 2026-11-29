<script lang="ts">
	import SiteRoot from '../SiteRoot.svelte';
	import PageSections from '../PageSections.svelte';
	import PageSection from '../PageSection.svelte';
	import DetailFrame from '../DetailFrame.svelte';
	import ListingFrame from '../ListingFrame.svelte';
	import ReadingFrame from '../ReadingFrame.svelte';
	import ArticleHeader from '../ArticleHeader.svelte';
	import SiteFooter from '../SiteFooter.svelte';
	import type { ProductFamily } from '../product-family.js';

	let {
		rootFamily,
		scopedFamily,
		explicitDetailRule,
		detailMeasure,
	}: {
		rootFamily?: ProductFamily;
		scopedFamily?: ProductFamily;
		explicitDetailRule?: 'hazard' | 'dimension' | 'line' | 'none';
		detailMeasure?: 'story' | string;
	} = $props();
</script>

<SiteRoot family={rootFamily} smoothScroll={false}>
	<PageSections family={scopedFamily}>
		<PageSection>
			<ArticleHeader title="How we measure" backHref="/" backLabel="Home" />
			<DetailFrame rule={explicitDetailRule} measure={detailMeasure}>
				{#snippet left()}<div>Left</div>{/snippet}
				{#snippet right()}<div>Right</div>{/snippet}
				<p>Body</p>
			</DetailFrame>
		</PageSection>
		<PageSection>
			<ListingFrame heading="Lines" subtitle="All lines" filterLabel="Filter">
				{#snippet filters()}<div>Filters</div>{/snippet}
				<p>Rows</p>
			</ListingFrame>
		</PageSection>
		<PageSection>
			<ReadingFrame
				title="Methodology"
				contentsLabel="Contents"
				sections={[{ id: 'intro', title: 'Intro' }]}
			>
				<section id="intro"><h2>Intro</h2></section>
			</ReadingFrame>
		</PageSection>
	</PageSections>
	<SiteFooter tagline="Measure" groups={[]}>
		{#snippet brand()}<span>Brand</span>{/snippet}
	</SiteFooter>
</SiteRoot>
