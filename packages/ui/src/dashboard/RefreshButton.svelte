<!--
  Manual refresh button built on `Button` with Lucide `RefreshCw`, busy spin state
  only while refreshing (honoring prefers-reduced-motion), and a polite `role="status"`
  announcement region. All labels and status copy are consumer-owned.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface RefreshButtonLabels {
		/** Resting accessible label and title. */
		idle: string;
		/** Accessible label and title while refreshing. */
		busy: string;
		/** Optional accessible label and title after a failed refresh. Defaults to `idle`. */
		failed?: string;
	}

	export interface RefreshButtonProps {
		/** Consumer-supplied accessible labels for idle, busy, and optional failed states. */
		labels: RefreshButtonLabels;
		/** Controlled busy flag. Drives `aria-busy`, disabled state, and icon rotation. */
		refreshing?: boolean;
		/** Marks the latest refresh attempt as failed. */
		failed?: boolean;
		/** Status message announced politely via `role="status"`. */
		statusMessage?: string;
		/** Renders `statusMessage` visually in a floating bubble when true, or screen-reader only when false. Defaults to `true`. */
		showStatusBubble?: boolean;
		/** Invoked when clicked. If a Promise is returned, busy state tracks it automatically. */
		onRefresh?: () => void | Promise<void>;
		/** Invoked when the user dismisses the status bubble via Escape or outside pointer press. */
		onDismissStatus?: () => void;
		/** Locks the icon-only button to `--size-tap-min` square dimensions. */
		fixedTapTarget?: boolean;
		disabled?: boolean;
		/** Optional visible content rendered beside the icon (for example a freshness stamp). */
		children?: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';
	import { cn } from '../cn/index.js';
	import { Button } from '../primitives/button/index.js';

	let {
		labels,
		refreshing = false,
		failed = false,
		statusMessage = '',
		showStatusBubble = true,
		onRefresh,
		onDismissStatus,
		fixedTapTarget = false,
		disabled = false,
		children,
		class: className,
	}: RefreshButtonProps = $props();

	let internalBusy = $state(false);
	let dismissedMessage = $state<string | null>(null);
	let controlEl = $state<HTMLDivElement | null>(null);

	const isRefreshing = $derived(refreshing || internalBusy);
	const currentLabel = $derived(
		isRefreshing ? labels.busy : failed ? (labels.failed ?? labels.idle) : labels.idle,
	);
	const visibleStatus = $derived(
		!isRefreshing && statusMessage && statusMessage !== dismissedMessage ? statusMessage : '',
	);

	function dismissStatus(): void {
		if (!visibleStatus) return;
		dismissedMessage = statusMessage;
		onDismissStatus?.();
	}

	async function handleClick(): Promise<void> {
		if (disabled || isRefreshing) return;
		dismissedMessage = null;
		if (!onRefresh) return;
		const maybePromise = onRefresh();
		if (maybePromise && typeof (maybePromise as PromiseLike<void>).then === 'function') {
			internalBusy = true;
			try {
				await maybePromise;
			} finally {
				internalBusy = false;
			}
		}
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') dismissStatus();
	}

	function handleWindowPointerDown(event: PointerEvent): void {
		if (!visibleStatus || !controlEl) return;
		if (!(event.target instanceof Node) || !controlEl.contains(event.target)) {
			dismissStatus();
		}
	}
</script>

<svelte:window
	onkeydowncapture={handleWindowKeydown}
	onpointerdowncapture={handleWindowPointerDown}
/>

<div
	bind:this={controlEl}
	class={cn('refresh-control', className)}
	data-slot="refresh-control"
>
	<Button
		type="button"
		variant="ghost"
		size={children ? 'sm' : 'icon-tap'}
		class={children ? 'min-h-11 max-w-full gap-1.5 px-1.5' : undefined}
		style={fixedTapTarget && !children
			? 'width: var(--size-tap-min); height: var(--size-tap-min);'
			: undefined}
		aria-label={children ? undefined : currentLabel}
		aria-busy={isRefreshing ? 'true' : undefined}
		title={currentLabel}
		onclick={handleClick}
		disabled={disabled || isRefreshing}
		data-slot="refresh-button"
		data-refreshing={isRefreshing ? 'true' : 'false'}
		data-refresh-failed={failed ? 'true' : 'false'}
	>
		{#if children}
			{@render children()}<span class="sr-only"> {currentLabel}</span>
		{/if}
		<span
			class="refresh-icon"
			class:refresh-icon--spin={isRefreshing}
			class:refresh-icon--failed={failed}
			data-motion={isRefreshing ? 'refresh-busy' : undefined}
			aria-hidden="true"
		>
			<RefreshCwIcon size={16} strokeWidth={2} aria-hidden="true" />
		</span>
	</Button>
	<p
		role="status"
		aria-live="polite"
		class={showStatusBubble ? 'refresh-status-bubble' : 'sr-only'}
		data-slot="refresh-status"
		data-failed={failed ? 'true' : undefined}
	>
		{#if visibleStatus}{visibleStatus}{/if}
	</p>
</div>

<style>
	.refresh-control {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
	}
	.refresh-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
		transform-origin: center;
	}
	.refresh-icon--failed {
		color: var(--destructive);
	}
	@media (prefers-reduced-motion: no-preference) {
		.refresh-icon--spin {
			animation: dashboard-refresh-spin 0.8s linear infinite;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.refresh-icon--spin {
			animation: none;
		}
	}
	@keyframes dashboard-refresh-spin {
		to {
			transform: rotate(360deg);
		}
	}
	.refresh-status-bubble {
		position: absolute;
		inset-block-start: calc(100% + 0.5rem);
		inset-inline-end: 0;
		z-index: var(--z-overlay);
		inline-size: max-content;
		max-inline-size: min(20rem, calc(100vw - 2rem));
		margin: 0;
		padding: 0.5rem 0.75rem;
		background: var(--popover);
		color: var(--popover-foreground);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-nav);
		font-family: var(--font-body);
		font-size: var(--text-small);
		line-height: 1.4;
	}
	.refresh-status-bubble:empty {
		padding: 0;
		border: 0;
		box-shadow: none;
	}
	.refresh-status-bubble[data-failed='true'] {
		border-color: var(--destructive);
	}
</style>
