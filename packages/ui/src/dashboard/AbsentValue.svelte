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
	import { Portal } from 'bits-ui';
	import { cn } from '../cn/index.js';
	import StateNotice from '../feedback/StateNotice.svelte';
	import { placeFloatingSurface, type FloatingSide } from '../internal/floating-placement.js';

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
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let noteEl = $state<HTMLSpanElement | null>(null);
	let noteLeft = $state(0);
	let noteTop = $state(0);
	let noteSide = $state<FloatingSide>('bottom');
	let notePlaced = $state(false);

	const ariaLabel = $derived(explanation ? `${label}, ${explanation}` : label);
	const interactive = $derived(variant === 'compact' && disclosure && Boolean(explanation));

	function toggle(): void {
		open = !open;
	}

	$effect(() => {
		if (!open) return;

		function handleKeydown(event: KeyboardEvent): void {
			if (event.key === 'Escape') {
				open = false;
				triggerEl?.focus({ preventScroll: true });
			}
		}

		function handlePointerDown(event: PointerEvent): void {
			const target = event.target;
			if (
				!(target instanceof Node) ||
				(!rootEl?.contains(target) && !noteEl?.contains(target))
			) {
				open = false;
			}
		}

		function close(): void {
			open = false;
		}

		window.addEventListener('keydown', handleKeydown);
		window.addEventListener('pointerdown', handlePointerDown);
		window.addEventListener('resize', close);
		document.addEventListener('scroll', close, true);
		return () => {
			window.removeEventListener('keydown', handleKeydown);
			window.removeEventListener('pointerdown', handlePointerDown);
			window.removeEventListener('resize', close);
			document.removeEventListener('scroll', close, true);
		};
	});

	$effect(() => {
		if (!open || !triggerEl || !noteEl) {
			notePlaced = false;
			return;
		}
		const anchorRect = triggerEl.getBoundingClientRect();
		const noteRect = noteEl.getBoundingClientRect();
		const vw = typeof window !== 'undefined' ? window.innerWidth : anchorRect.right;
		const vh = typeof window !== 'undefined' ? window.innerHeight : anchorRect.bottom;
		const placement = placeFloatingSurface({
			anchor: {
				x: anchorRect.left,
				y: anchorRect.top,
				width: anchorRect.width,
				height: anchorRect.height,
			},
			surface: { width: noteRect.width, height: noteRect.height },
			bounds: { x: 0, y: 0, width: vw, height: vh },
			preferredSide: 'bottom',
			gap: 10,
			edgePadding: 12,
		});
		noteLeft = placement.x;
		noteTop = placement.y;
		noteSide = placement.side;
		notePlaced = true;
	});
</script>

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
				bind:this={triggerEl}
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
			{#if open}
				<Portal>
					<span
						bind:this={noteEl}
						id={explanationId}
						role="note"
						class="absent-value-note"
						class:absent-value-note--placed={notePlaced}
						data-slot="absent-value-note"
						data-side={noteSide}
						style:left={`${noteLeft}px`}
						style:top={`${noteTop}px`}
					>
						{explanation}
					</span>
				</Portal>
			{/if}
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
		position: fixed;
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
		opacity: 0;
		transition: opacity var(--duration-instant) var(--ease-out);
	}
	.absent-value-note--placed {
		opacity: 1;
	}
	@media (prefers-reduced-motion: reduce) {
		.absent-value-note {
			transition: none;
		}
	}
</style>
