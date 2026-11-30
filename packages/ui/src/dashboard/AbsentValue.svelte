<!--
  Honest absence renderer: displays a clear consumer-supplied placeholder or short absence
  label with an optional accessible explanation note, never formatting unknown values as zero.
-->
<script lang="ts" module>
	export type AbsentValueVariant = 'inline' | 'row' | 'block' | 'compact';
	export type AbsentValueTone = 'neutral' | 'muted' | 'warning';

	export interface AbsentValueProps {
		/** Visible placeholder or short absence label supplied by the consumer. */
		label: string;
		/** Optional accessible explanation for why the value is absent. */
		explanation?: string;
		/** Visual presentation density. Defaults to `'inline'`. */
		variant?: AbsentValueVariant;
		/** Semantic tone for visual emphasis. Defaults to `'neutral'`. */
		tone?: AbsentValueTone;
		/**
		 * When `variant === 'compact'` and `explanation` is provided, renders an accessible
		 * disclosure button that toggles the explanation note. Defaults to `true`.
		 */
		disclosure?: boolean;
		/** Decorative glyph passed to `StateNotice` for non-compact variants. Defaults to `'·'`. */
		glyph?: string;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import { StateNotice } from '../feedback/index.js';

	let {
		label,
		explanation,
		variant = 'inline',
		tone = 'neutral',
		disclosure = true,
		glyph = '·',
		class: className,
	}: AbsentValueProps = $props();

	const explanationId = $props.id();
	let open = $state(false);
	let rootEl = $state<HTMLSpanElement | null>(null);

	const ariaLabel = $derived(explanation ? `${label}, ${explanation}` : label);
	const interactive = $derived(variant === 'compact' && disclosure && Boolean(explanation));

	function toggle(): void {
		open = !open;
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (open && event.key === 'Escape') {
			open = false;
		}
	}

	function handleWindowPointerDown(event: PointerEvent): void {
		if (!open || !rootEl) return;
		if (!(event.target instanceof Node) || !rootEl.contains(event.target)) {
			open = false;
		}
	}
</script>

<svelte:window
	onkeydown={handleWindowKeydown}
	onpointerdown={handleWindowPointerDown}
/>

{#if variant === 'compact'}
	<span
		bind:this={rootEl}
		class={cn('absent-value-compact', className)}
		data-slot="absent-value"
		data-variant="compact"
		data-density="compact"
		data-tone={tone}
		aria-label={interactive ? undefined : ariaLabel}
		title={interactive ? undefined : explanation}
	>
		{#if interactive && explanation}
			<button
				type="button"
				class="absent-value-trigger"
				aria-expanded={open}
				aria-controls={explanationId}
				aria-label={ariaLabel}
				title={explanation}
				onclick={toggle}
			>
				{label}
			</button>
			<span
				id={explanationId}
				role="note"
				class="absent-value-note"
				data-slot="absent-value-note"
				hidden={!open}
			>
				{explanation}
			</span>
		{:else}
			<span>{label}</span>
		{/if}
	</span>
{:else}
	<StateNotice
		title={label}
		body={explanation}
		{glyph}
		presentation={variant === 'row' ? 'row' : variant === 'block' ? 'silo' : 'pill'}
		tone={tone === 'warning' ? 'warning' : 'neutral'}
		role={variant === 'block' ? 'status' : undefined}
		aria-live={variant === 'block' ? 'polite' : undefined}
		aria-label={ariaLabel}
		class={className}
		data-slot="absent-value"
		data-variant={variant}
		data-density={variant === 'inline' ? 'chip' : variant}
		data-tone={tone}
	/>
{/if}

<style>
	.absent-value-compact {
		position: relative;
		display: inline-flex;
		align-items: baseline;
		max-inline-size: 100%;
		min-inline-size: 0;
		color: var(--muted-foreground);
		font-size: var(--text-micro);
		line-height: 1.4;
		white-space: nowrap;
	}
	.absent-value-compact[data-tone='warning'] {
		color: var(--accent-text);
	}
	.absent-value-trigger {
		min-inline-size: var(--size-tap-min);
		min-block-size: var(--size-tap-min);
		margin-block: calc((1lh - var(--size-tap-min)) / 2);
		overflow: hidden;
		text-overflow: ellipsis;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		white-space: inherit;
		cursor: help;
		text-decoration: underline dotted;
		text-underline-offset: 0.2em;
	}
	.absent-value-trigger:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
	.absent-value-note {
		position: absolute;
		inset-block-start: calc(100% + 0.375rem);
		inset-inline-start: 0;
		z-index: var(--z-overlay);
		inline-size: max-content;
		max-inline-size: min(24rem, calc(100vw - 2rem));
		padding: 0.625rem 0.75rem;
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		background: var(--card);
		color: var(--foreground);
		box-shadow: var(--shadow-card);
		font-family: var(--font-body);
		font-size: var(--text-small);
		line-height: 1.5;
		white-space: normal;
		overflow-wrap: break-word;
		word-break: normal;
	}
	.absent-value-note[hidden] {
		display: none;
	}
</style>
