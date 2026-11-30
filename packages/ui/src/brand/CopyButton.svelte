<!--
  Tactile copy button with Copy -> Copied checkmark confirmation, zero-width-jump label swap,
  polite live-region status announcement, auto-reset, and optional clipboard-denied fallback field.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ActionButtonSize } from './ActionButton.svelte';

	export type CopyButtonResult = 'copied' | 'failed';

	export interface CopyButtonProps {
		/** Text or URL copied to the clipboard. */
		text: string;
		/** Button label at rest, supplied by the consumer. */
		label: string;
		/** Visible label while in the copied confirmation state. */
		copiedLabel: string;
		/** Screen-reader polite status announcement after a successful copy. Defaults to `copiedLabel`. */
		announcement?: string;
		/** Shown and announced when clipboard access is denied or unavailable. */
		failedLabel?: string;
		/** When set, renders a labelled readonly textarea selected on clipboard failure. */
		fallbackLabel?: string;
		/** Milliseconds before resetting from copied back to idle. Set 0 to disable auto-reset. */
		resetMs?: number;
		/** Visual padding scale; keeps the 44px touch target floor. */
		size?: ActionButtonSize;
		/** Optional custom resting icon; defaults to a Copy icon and swaps to Check when copied. */
		icon?: Snippet;
		/** Fired after each copy attempt resolves. */
		onCopy?: (result: CopyButtonResult) => void;
		disabled?: boolean;
		class?: string;
	}
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import { cn } from '../cn/index.js';
	import ActionButton from './ActionButton.svelte';

	let {
		text,
		label,
		copiedLabel,
		announcement,
		failedLabel,
		fallbackLabel,
		resetMs = 2000,
		size = 'default',
		icon: restingIcon,
		onCopy,
		disabled = false,
		class: className,
	}: CopyButtonProps = $props();

	const fallbackId = $props.id();
	let copyState = $state<'idle' | 'copied' | 'failed'>('idle');
	let statusText = $state('');
	let fallbackArea = $state<HTMLTextAreaElement>();
	let resetTimer: ReturnType<typeof setTimeout> | undefined;
	let copyRun = 0;
	let destroyed = false;

	const showFallback = $derived(copyState === 'failed' && Boolean(fallbackLabel));
	const visibleLabel = $derived(
		copyState === 'copied'
			? copiedLabel
			: copyState === 'failed' && !showFallback && failedLabel
				? failedLabel
				: label,
	);

	async function handleCopy(): Promise<void> {
		const run = ++copyRun;
		clearTimeout(resetTimer);
		resetTimer = undefined;
		copyState = 'idle';
		statusText = '';
		await tick();
		if (destroyed || run !== copyRun) return;

		try {
			await navigator.clipboard.writeText(text);
			if (destroyed || run !== copyRun) return;
			copyState = 'copied';
			statusText = announcement ?? copiedLabel;
			onCopy?.('copied');
			if (resetMs > 0) {
				resetTimer = setTimeout(() => {
					if (destroyed || run !== copyRun) return;
					copyState = 'idle';
				}, resetMs);
			}
		} catch {
			if (destroyed || run !== copyRun) return;
			copyState = 'failed';
			statusText = failedLabel ?? '';
			onCopy?.('failed');
			if (fallbackLabel) {
				await tick();
				if (destroyed || run !== copyRun) return;
				fallbackArea?.focus();
				fallbackArea?.select();
			} else if (resetMs > 0) {
				resetTimer = setTimeout(() => {
					if (destroyed || run !== copyRun) return;
					copyState = 'idle';
				}, resetMs);
			}
		}
	}

	$effect(() => () => {
		destroyed = true;
		clearTimeout(resetTimer);
		resetTimer = undefined;
	});
</script>

<div class={cn('copy-button', className)} data-slot="copy-button" data-state={copyState}>
	<ActionButton
		{size}
		{disabled}
		tone={copyState === 'copied' ? 'confirmed' : 'default'}
		class="copy-button-trigger"
		data-copy-state={copyState}
		onclick={handleCopy}
	>
		{#snippet icon()}
			<span class="copy-button-icon-stack" data-copied={copyState === 'copied' ? 'true' : 'false'}>
				<span class="copy-button-icon-idle">
					{#if restingIcon}
						{@render restingIcon()}
					{:else}
						<CopyIcon aria-hidden="true" />
					{/if}
				</span>
				<span class="copy-button-icon-copied">
					<CheckIcon aria-hidden="true" />
				</span>
			</span>
		{/snippet}
		<span class="copy-button-label-stack">
			<span class="copy-button-label-sizer" aria-hidden="true">{label}</span>
			<span class="copy-button-label-sizer" aria-hidden="true">{copiedLabel}</span>
			<span class="copy-button-label-current">{visibleLabel}</span>
		</span>
	</ActionButton>
	<span
		class={showFallback && statusText ? 'copy-button-status' : 'sr-only'}
		role="status"
		aria-live="polite"
		aria-atomic="true"
	>
		{statusText}
	</span>
	{#if showFallback}
		<div class="copy-button-fallback" data-slot="copy-button-fallback">
			<label for={fallbackId} class="copy-button-fallback-label">{fallbackLabel}</label>
			<textarea
				id={fallbackId}
				bind:this={fallbackArea}
				readonly
				value={text}
				rows="3"
				class="copy-button-fallback-field"
			></textarea>
		</div>
	{/if}
</div>

<style>
	.copy-button {
		display: inline-grid;
		justify-items: start;
		gap: 0.375rem;
		min-inline-size: 0;
		max-inline-size: 100%;
	}
	.copy-button :global(.copy-button-trigger) {
		inline-size: 100%;
	}
	.copy-button-icon-stack {
		display: grid;
		place-items: center;
		inline-size: 1rem;
		block-size: 1rem;
	}
	.copy-button-icon-idle,
	.copy-button-icon-copied {
		grid-area: 1 / 1;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition:
			opacity var(--duration-fast) var(--ease-out),
			transform var(--duration-fast) var(--ease-out);
	}
	.copy-button-icon-copied {
		opacity: 0;
		transform: scale(0.7);
	}
	.copy-button-icon-stack[data-copied='true'] .copy-button-icon-idle {
		opacity: 0;
		transform: scale(0.7);
	}
	.copy-button-icon-stack[data-copied='true'] .copy-button-icon-copied {
		opacity: 1;
		transform: scale(1);
	}
	/* Overlay the resting and copied labels in one grid cell so toggling Copy -> Copied
	   never shifts neighboring buttons in an ActionBar. */
	.copy-button-label-stack {
		display: inline-grid;
		align-items: center;
	}
	.copy-button-label-sizer,
	.copy-button-label-current {
		grid-area: 1 / 1;
	}
	.copy-button-label-sizer {
		visibility: hidden;
		pointer-events: none;
		user-select: none;
	}
	.copy-button-status {
		font-size: var(--text-caption);
		color: var(--muted-foreground);
	}
	.copy-button-fallback {
		display: grid;
		gap: 0.25rem;
		inline-size: 100%;
		min-inline-size: 0;
	}
	.copy-button-fallback-label {
		font-size: var(--text-caption);
		color: var(--muted-foreground);
	}
	.copy-button-fallback-field {
		inline-size: 100%;
		min-inline-size: 0;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: var(--background);
		color: var(--foreground);
		font-family: var(--font-mono);
		font-size: var(--text-caption);
		resize: vertical;
	}
	@media (prefers-reduced-motion: reduce) {
		.copy-button-icon-idle,
		.copy-button-icon-copied {
			transition: none;
			transform: none;
		}
	}
</style>
