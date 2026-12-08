<script lang="ts">
	import { SegmentedChoice, type SegmentedChoiceOption } from '@yesid/ui/brand';

	const en2: readonly SegmentedChoiceOption[] = [
		{ key: 'yesterday', label: 'Yesterday' },
		{ key: 'last-month', label: 'Last month' },
	];
	const en3: readonly SegmentedChoiceOption[] = [
		{ key: 'last-week', label: 'Last week' },
		{ key: 'last-month', label: 'Last month' },
		{ key: 'last-quarter', label: 'Last quarter' },
	];
	const en4: readonly SegmentedChoiceOption[] = [
		{ key: 'yesterday', label: 'Yesterday' },
		{ key: 'last-week', label: 'Last week' },
		{ key: 'last-month', label: 'Last month' },
		{ key: 'all-time', label: 'All time' },
	];
	const en6: readonly SegmentedChoiceOption[] = [
		{ key: 'today', label: 'Today' },
		{ key: 'yesterday', label: 'Yesterday' },
		{ key: 'last-7-days', label: 'Last 7 days' },
		{ key: 'last-month', label: 'Last month' },
		{ key: 'last-quarter', label: 'Last quarter' },
		{ key: 'last-year', label: 'Last year', disabled: true },
	];

	const fr2: readonly SegmentedChoiceOption[] = [
		{ key: 'hier', label: 'Hier' },
		{ key: 'mois-dernier', label: 'Mois dernier' },
	];
	const fr3: readonly SegmentedChoiceOption[] = [
		{ key: 'semaine', label: 'Semaine dernière' },
		{ key: 'mois', label: 'Mois dernier' },
		{ key: 'trimestre', label: 'Dernier trimestre' },
	];
	const fr4: readonly SegmentedChoiceOption[] = [
		{ key: 'hier', label: 'Hier' },
		{ key: 'semaine', label: 'Semaine dernière' },
		{ key: 'mois', label: 'Mois dernier' },
		{ key: 'annee', label: 'Dernière année' },
	];
	const fr6: readonly SegmentedChoiceOption[] = [
		{ key: 'jour', label: 'Ce jour' },
		{ key: 'hier', label: 'Hier' },
		{ key: '7-jours', label: '7 derniers jours' },
		{ key: 'mois', label: 'Mois dernier' },
		{ key: 'trimestre', label: 'Dernier trimestre' },
		{ key: 'annee', label: 'Dernière année', disabled: true },
	];

	const longWords: readonly SegmentedChoiceOption[] = [
		{ key: 'cable', label: 'Téléphérique' },
		{ key: 'slowdowns', label: 'Ralentissements' },
		{ key: 'transfers', label: 'Correspondances' },
		{ key: 'access', label: 'Accessibilité' },
	];

	let en2Value = $state('last-month');
	let en3Value = $state('last-month');
	let en4Value = $state('last-month');
	let en6Value = $state('last-month');
	let fr2Value = $state('mois-dernier');
	let fr3Value = $state('mois');
	let fr4Value = $state('mois');
	let fr6Value = $state('mois');
	let appEn4Value = $state('last-month');
	let appFr4Value = $state('mois');
	let longMonoValue = $state('cable');
	let longAppValue = $state('cable');
	let defaultValue = $state('last-month');
	let fitRowValue = $state('last-month');
</script>

<svelte:head><title>SegmentedChoice joined grid · yesid.design</title></svelte:head>

<h1>SegmentedChoice joined grid</h1>

<div class="fixtures">
	<section aria-labelledby="en-heading">
		<h2 id="en-heading">English (mono font)</h2>
		<div class="case" data-fixture="en-2">
			<SegmentedChoice options={en2} value={en2Value} label="English two choices" variant="joined-grid" onSelect={(key) => (en2Value = key)} />
		</div>
		<div class="case" data-fixture="en-3">
			<SegmentedChoice options={en3} value={en3Value} label="English three choices" variant="joined-grid" onSelect={(key) => (en3Value = key)} />
		</div>
		<div class="case" data-fixture="en-4">
			<SegmentedChoice options={en4} value={en4Value} label="English four choices" variant="joined-grid" onSelect={(key) => (en4Value = key)} />
		</div>
		<div class="case" data-fixture="en-6">
			<SegmentedChoice options={en6} value={en6Value} label="English six choices" variant="joined-grid" onSelect={(key) => (en6Value = key)} />
		</div>
	</section>

	<section aria-labelledby="fr-heading" lang="fr">
		<h2 id="fr-heading">Français (mono font)</h2>
		<div class="case" data-fixture="fr-2">
			<SegmentedChoice options={fr2} value={fr2Value} label="Deux choix" variant="joined-grid" onSelect={(key) => (fr2Value = key)} />
		</div>
		<div class="case" data-fixture="fr-3">
			<SegmentedChoice options={fr3} value={fr3Value} label="Trois choix" variant="joined-grid" onSelect={(key) => (fr3Value = key)} />
		</div>
		<div class="case" data-fixture="fr-4">
			<SegmentedChoice options={fr4} value={fr4Value} label="Quatre choix" variant="joined-grid" onSelect={(key) => (fr4Value = key)} />
		</div>
		<div class="case" data-fixture="fr-6">
			<SegmentedChoice options={fr6} value={fr6Value} label="Six choix" variant="joined-grid" onSelect={(key) => (fr6Value = key)} />
		</div>
	</section>

	<section aria-labelledby="app-heading" data-family="app">
		<h2 id="app-heading">App register (body font)</h2>
		<div class="case" data-fixture="app-en-4">
			<SegmentedChoice options={en4} value={appEn4Value} label="App English four choices" variant="joined-grid" onSelect={(key) => (appEn4Value = key)} />
		</div>
		<div class="case" data-fixture="app-fr-4" lang="fr">
			<SegmentedChoice options={fr4} value={appFr4Value} label="App quatre choix" variant="joined-grid" onSelect={(key) => (appFr4Value = key)} />
		</div>
		<div class="case" data-fixture="app-long-words" lang="fr">
			<SegmentedChoice options={longWords} value={longAppValue} label="Mots longs (app)" variant="joined-grid" onSelect={(key) => (longAppValue = key)} />
		</div>
	</section>

	<section aria-labelledby="long-heading" lang="fr">
		<h2 id="long-heading">Long words (mono font)</h2>
		<div class="case" data-fixture="long-words">
			<SegmentedChoice options={longWords} value={longMonoValue} label="Mots longs" variant="joined-grid" onSelect={(key) => (longMonoValue = key)} />
		</div>
	</section>

	<section aria-labelledby="variants-heading">
		<h2 id="variants-heading">Default and fit-row variants</h2>
		<div class="case" data-fixture="variant-default">
			<SegmentedChoice options={en3} value={defaultValue} label="Default variant choices" onSelect={(key) => (defaultValue = key)} />
		</div>
		<div class="case" data-fixture="variant-fit-row">
			<SegmentedChoice options={en3} value={fitRowValue} label="Fit-row variant choices" variant="fit-row" onSelect={(key) => (fitRowValue = key)} />
		</div>
	</section>
</div>

<style>
	h1 { font-size: var(--text-title); }
	h2 { margin-block-end: 0.75rem; font-size: var(--text-heading); }
	.fixtures { display: grid; gap: 2rem; max-inline-size: 24rem; }
	section { display: grid; gap: 1rem; min-inline-size: 0; }
	.case { min-inline-size: 0; }
</style>
