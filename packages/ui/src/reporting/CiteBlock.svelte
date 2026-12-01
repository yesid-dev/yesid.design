<!--
  Copyable citation block built on `CopyButton`. Inserts soft break opportunities inside
  URLs after punctuation so long links wrap cleanly without splitting words.
-->
<script lang="ts" module>
	import type { CopyButtonResult } from '../brand/CopyButton.svelte';

	export interface CitationPart {
		text: string;
		address: boolean;
	}

	/** Split a citation so web addresses may wrap after punctuation without splitting words. */
	export function splitCitationParts(text: string): CitationPart[] {
		return text
			.split(/(https?:\/\/\S+)/u)
			.filter(Boolean)
			.map((part) => ({ text: part, address: /^https?:\/\//u.test(part) }));
	}

	export interface CiteBlockProps {
		/** Full citation text displayed and copied to the clipboard. */
		text: string;
		/** Copy button resting label. */
		copyLabel: string;
		/** Copy button confirmed label after a successful copy. */
		copiedLabel: string;
		/** Polite screen-reader status announcement after copying. */
		announcement?: string;
		/** Message shown and announced when clipboard access is unavailable. */
		failedLabel?: string;
		/** Readonly fallback field label rendered when clipboard access fails. */
		fallbackLabel?: string;
		/** Optional callback fired after each copy attempt resolves. */
		onCopy?: (result: CopyButtonResult) => void;
		class?: string;
	}
</script>

<script lang="ts">
	import CopyButton from '../brand/CopyButton.svelte';
	import { cn } from '../cn/index.js';

	let {
		text,
		copyLabel,
		copiedLabel,
		announcement,
		failedLabel,
		fallbackLabel,
		onCopy,
		class: className,
	}: CiteBlockProps = $props();

	const parts = $derived(splitCitationParts(text));
</script>

<div class={cn('cite-block grid min-w-0 justify-items-start gap-2', className)} data-slot="cite-block">
	<p
		class="m-0 min-w-0 group-data-[cite-window]/cite:max-w-[72ch] group-data-[cite-window]/cite:wrap-anywhere group-data-[cite-window]/cite:font-mono"
		data-slot="cite-text"
	>
		{#each parts as part, index (index)}{#if part.address}{#each part.text.split(/(?<=[/?&=#_.:%-])/u) as piece, pieceIndex (pieceIndex)}{piece}<wbr
					/>{/each}{:else}{part.text}{/if}{/each}
	</p>
	<div
		class="min-w-0 max-w-full group-data-[cite-window]/cite:row-start-1 group-data-[cite-window]/cite:justify-self-end"
	>
		<CopyButton
			size="compact"
			{text}
			label={copyLabel}
			{copiedLabel}
			{announcement}
			{failedLabel}
			{fallbackLabel}
			{onCopy}
		/>
	</div>
</div>

<style>
	.cite-block :global([data-slot='action-button'] .action-button-label) {
		overflow-wrap: normal;
		word-break: normal;
	}
</style>
