<script lang="ts">
	import { Stamp } from '@yesid/ui/brand';
	import { Switch } from '@yesid/ui/switch';

	let paused = $state(false);
	let updatedAt = $state(new Date('2026-11-27T12:00:00Z'));

	function agoLabel(seconds: number): string {
		const age = seconds < 60 ? `${seconds} s`
			: seconds < 3600 ? `${Math.floor(seconds / 60)} min`
			: seconds < 86400 ? `${Math.floor(seconds / 3600)} h`
			: `${Math.floor(seconds / 86400)} d`;
		return `Service information updated ${age} ago`;
	}
</script>

<svelte:head><title>Live controls · yesid.design</title></svelte:head>

<h1>Live controls</h1>

<section aria-labelledby="freshness">
	<h2 id="freshness">Service updates</h2>
	<Switch label="Pause live updates" stateLabels={{ on: 'Paused', off: 'Live' }} bind:checked={paused} />
	<p><Stamp kind="live" {paused} label={paused ? 'Paused · last updated at 2 p.m.' : 'Live · last updated at 2 p.m.'} /></p>
</section>

<section aria-labelledby="narrow-rail">
	<h2 id="narrow-rail">Narrow rail</h2>
	<div class="narrow-rail" data-testid="narrow-rail">
		<Switch label="Suspendre les mises à jour" stateLabels={{ on: 'Oui', off: 'Non' }} class="w-full" />
		<Switch label="Pause" stateLabels={{ on: 'On', off: 'Off' }} class="w-full" />
	</div>
</section>

<section aria-labelledby="live-age">
	<h2 id="live-age">Live age</h2>
	<div class="age-row" data-testid="live-age-row">
		<span>Now</span>
		<Stamp kind="live" label="Live service" {updatedAt} {agoLabel} />
		<button type="button" onclick={() => { updatedAt = new Date(); }}>Refresh</button>
	</div>
</section>

<style>
	h1 { font-size: var(--text-title); }
	h2 { margin-block-end: 0.75rem; font-size: var(--text-heading); }
	section { margin-block: 1.5rem; min-inline-size: 0; }
	p { margin-block-start: 0.75rem; }
	.narrow-rail {
		display: grid;
		gap: 0.75rem;
		inline-size: 233px;
		max-inline-size: 100%;
	}
	.age-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: center;
		gap: 0.5rem;
	}
	.age-row button { min-block-size: var(--size-tap-min); }
</style>
