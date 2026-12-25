<script lang="ts">
	import DownloadIcon from '@lucide/svelte/icons/download';
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import QuoteIcon from '@lucide/svelte/icons/quote';
	import { ActionBar, ActionButton, CopyButton, type ActionBarLayout } from '@yesid/ui/brand';
</script>

<svelte:head><title>Action bar</title></svelte:head>
<h1 id="main" class="font-heading text-title">Action bar</h1>
{#snippet bar(label: string, layout: ActionBarLayout)}
	<ActionBar {label} {layout}>
		<CopyButton text="https://example.com/record" label="Copy link" copiedLabel="Copied" />
		<ActionButton href="/action-bar">
			{#snippet icon()}<DownloadIcon aria-hidden="true" />{/snippet}
			Download
		</ActionButton>
		<ActionButton>
			{#snippet icon()}<QuoteIcon aria-hidden="true" />{/snippet}
			Cite
		</ActionButton>
		<ActionButton>
			{#snippet icon()}<PrinterIcon aria-hidden="true" />{/snippet}
			Print
		</ActionButton>
	</ActionBar>
{/snippet}
<div class="py-6">{@render bar('Even rows on a phone', 'even-mobile')}</div>
<div class="flex justify-end">{@render bar('At the end of a row', 'wrap')}</div>
