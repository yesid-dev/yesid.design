<script lang="ts">
	import SiteFooter, { type SiteFooterProps } from '../SiteFooter.svelte';
	let props: Pick<SiteFooterProps, 'edge' | 'statusStart'> = $props();
</script>
{#snippet brand()}<span>Brand</span>{/snippet}
<SiteFooter tagline="Tagline" groups={[]} {brand} edge={props.edge} statusStart={props.statusStart} />
