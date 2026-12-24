<script lang="ts">
	import { CollapsibleSection, TocPill, createSectionJump, type TocEntry } from '@yesid/ui/brand';
	import { AppFrame } from '@yesid/ui/layout';

	let { data } = $props();
	const ids = ['period', 'method', 'sources', 'limits'];
	const entries: TocEntry[] = ids.map((id) => ({ id, title: `Section ${id}`, level: 2, children: [] }));
	const navigation = createSectionJump();
	$effect(() => navigation.register(entries));
	const copy = $derived({ openAria: 'Open panel', closeAria: 'Close panel', showPill: data.showPill });
	let railOpen = $state(false);
</script>

<svelte:head><title>Bottom dock</title></svelte:head>

{#snippet rail()}<button type="button" class="min-h-11 px-4">Weekdays</button>{/snippet}
{#snippet header()}<div class="p-4">Header</div>{/snippet}

<AppFrame
	{header}
	mainLabel="Bottom dock"
	controlsRail={data.rails > 0
		? { ...copy, rail, label: 'Filters', summary: 'All days', open: railOpen, onOpenChange: (open: boolean) => (railOpen = open) }
		: undefined}
	evidence={data.rails > 1 ? { ...copy, rail, label: 'Evidence', summary: '12 sources' } : undefined}
>
	<div class="flex flex-col gap-6 p-4">
		<h1 class="text-title font-heading font-bold">Bottom dock</h1>
		{#if !data.showPill}<button type="button" class="min-h-11 self-start" onclick={() => (railOpen = true)}>Open filters</button>{/if}
		{#each ids as id (id)}
			<CollapsibleSection title={`Section ${id}`} anchor={id}>
				{#each [1, 2, 3, 4] as n (n)}
					<p class="py-3">Paragraph {n} of {id}. <a href="#main" data-fixture="prose-link">Link {n} in {id}</a>.</p>
				{/each}
			</CollapsibleSection>
		{/each}
	</div>
	{#if data.contents}<TocPill {entries} {navigation} openAria="Open contents" closeAria="Close contents" />{/if}
</AppFrame>
