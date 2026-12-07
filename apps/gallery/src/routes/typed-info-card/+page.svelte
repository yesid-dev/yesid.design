<script lang="ts">
	import { TypedInfoCard } from '@yesid/ui/dashboard';
</script>

<svelte:head><title>Typed information cards · yesid.design</title></svelte:head>

<h1>Typed information cards</h1>

<div class="cards">
	<section aria-labelledby="plain-cards">
		<h2 id="plain-cards">Plain</h2>
		<TypedInfoCard plain kind="definition" label="Definition" headingLevel={3} class="plain-alone">
			<p>Share of departures that left within one minute early and five minutes late.</p>
		</TypedInfoCard>
		<TypedInfoCard plain kind="caveat" label="Limits" meta="Updated daily" headingLevel={3} class="plain-meta">
			<p>Cancelled trips count only when the agency publishes them.</p>
		</TypedInfoCard>
	</section>

	<section aria-labelledby="card-cards">
		<h2 id="card-cards">Card</h2>
		<TypedInfoCard kind="formula" label="The math" headingLevel={3} class="card-alone">
			<p>On-time departures divided by departures with a reading.</p>
		</TypedInfoCard>
		<TypedInfoCard kind="exclusion" label="What it is not" meta="Scope" headingLevel={3} class="card-meta">
			<p>It is not a measure of crowding or comfort.</p>
		</TypedInfoCard>
	</section>
</div>

<style>
	h1 { font-size: var(--text-title); }
	h2 { margin-block-end: 0.75rem; font-size: var(--text-heading); }
	.cards { display: grid; gap: 1.5rem; max-inline-size: 40rem; }
	section { display: grid; gap: 1rem; min-inline-size: 0; }
</style>
