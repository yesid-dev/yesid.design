<!--
  Single key-value evidence row for `FactList`. Supports optional label subtext,
  value subtext, emphasis scale, mono/body font modes, busy state, and a full-width note.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type FactRowFont = 'mono' | 'body';

	export interface FactRowProps {
		id?: string;
		/** Term label supplied by the consumer. */
		label: string;
		/** Marks the value cell `aria-busy` while data is loading. */
		busy?: boolean;
		/** Muted supporting detail line rendered beneath the value. */
		detail?: string;
		/** Muted supporting line rendered beneath the label. */
		labelDetail?: string;
		/** Highlights the value in display heading weight. Defaults to `false`. */
		emphasis?: boolean;
		/** Value typography: `'mono'` for figures and codes, `'body'` for prose. Defaults to `'mono'`. */
		font?: FactRowFont;
		/** Full-width explanatory note rendered beneath the row. */
		note?: Snippet;
		/** Value content. */
		children: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import { Separator } from '../primitives/separator/index.js';

	let {
		id,
		label,
		busy,
		detail,
		labelDetail,
		emphasis = false,
		font = 'mono',
		note,
		children,
		class: className,
	}: FactRowProps = $props();
</script>

<div {id} class={cn('fact relative', className)} data-slot="fact-row">
	<dt class="py-2 print:py-0">
		<div class="fact-stroke">
			<Separator decorative class="absolute inset-x-0 top-0 print:hidden" />
		</div>
		{label}
		{#if labelDetail}
			<span class="block text-small text-muted-foreground">{labelDetail}</span>
		{/if}
	</dt>
	<dd
		class={cn('m-0 py-2 tabular-nums print:py-0', font === 'body' ? 'font-sans' : 'font-mono')}
		aria-busy={busy ? 'true' : undefined}
	>
		{#if emphasis}
			<strong class="font-heading text-heading font-extrabold">{@render children()}</strong>
		{:else}
			{@render children()}
		{/if}
		{#if detail}
			<span class="block font-sans text-small text-muted-foreground">{detail}</span>
		{/if}
	</dd>
	{#if note}
		<dd class="note col-span-full m-0 pb-2 font-sans text-muted-foreground print:pb-0">
			{@render note()}
		</dd>
	{/if}
</div>

<style>
	.fact {
		display: grid;
		grid-template-columns: var(
			--fact-row-columns,
			minmax(min(9rem, 45%), 1fr) minmax(0, max-content)
		);
		min-block-size: var(--size-tap-min);
		align-items: baseline;
		gap: 0.25em 1em;
		overflow-wrap: break-word;
	}
	.fact:first-child .fact-stroke {
		display: var(--fact-leading, block);
	}
	dt {
		min-inline-size: 0;
		overflow-wrap: normal;
		word-break: normal;
	}
	dd {
		min-inline-size: 0;
		text-align: end;
	}
	.note {
		text-align: start;
	}
	.note,
	dd :global(p) {
		font-family: var(--font-body);
	}
	@container fact-list (inline-size < 24rem) {
		dd :global(p) {
			text-align: start;
		}
	}
	@container fact-list (inline-size < 17rem) {
		.fact {
			grid-template-columns: minmax(0, 1fr);
		}
		dd {
			text-align: start;
		}
	}
</style>
