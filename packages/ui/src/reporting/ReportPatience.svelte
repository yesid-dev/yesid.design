<!--
  Report-level progressive loading coordinator and retry control.
  Announces loading -> slow/busy -> done transitions politely through one live region,
  optionally renders a visible patience notice with `LoadingSpinner`, and surfaces a
  sticky `StateNotice` + `Button` retry control when failures occur.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type ReportPatienceStage = 'idle' | 'loading' | 'slow' | 'busy' | 'done';

	export interface ReportPatienceLabels {
		/** Announced when loading starts. */
		loading: string;
		/** Announced (and shown when `showPatienceNotice` is true) once loading exceeds `slowAfterMs`. */
		slow: string;
		/** Announced when waiting for a busy queue or slot. Defaults to `slow`. */
		busy?: string;
		/** Optional announcement emitted when a slow load finishes cleanly. */
		done?: string;
		/** Title for the sticky retry `StateNotice`. */
		retryTitle: string;
		/** Optional descriptive body for the sticky retry `StateNotice`. */
		retryBody?: string;
		/** Label for the retry `Button`. */
		retryAction: string;
	}

	export interface ReportPatienceProps {
		/** Consumer-owned status, patience, and retry copy. */
		labels: ReportPatienceLabels;
		/** Scope key; changing it resets slow/done timers for a fresh view or filter. */
		scope?: string;
		/** Milliseconds before escalating from `'loading'` to `'slow'`. Defaults to `3000`. */
		slowAfterMs?: number;
		/** Explicit loading flag when not relying solely on nested `ReportPending` children. */
		loading?: boolean;
		/** Explicit busy/queued flag. */
		busy?: boolean;
		/** Renders a visible `StateNotice` + `LoadingSpinner` during `'slow'` or `'busy'` stages. Defaults to `false`. */
		showPatienceNotice?: boolean;
		/** Displays the retry control when `onRetry` or child retry callbacks are available. */
		failed?: boolean;
		/** Retry callback invoked alongside any registered child retries. */
		onRetry?: () => void;
		/** Optional cooldown message displayed instead of the retry control. */
		retryWaitMessage?: string | null;
		children?: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { cn } from '../cn/index.js';
	import { LoadingSpinner } from '../dashboard/index.js';
	import { StateNotice } from '../feedback/index.js';
	import { Button } from '../primitives/button/index.js';
	import { setReportPatienceContext } from './patience-context.js';

	let {
		labels,
		scope = '',
		slowAfterMs = 3000,
		loading = false,
		busy = false,
		showPatienceNotice = false,
		failed = false,
		onRetry,
		retryWaitMessage = null,
		children,
		class: className,
	}: ReportPatienceProps = $props();

	let registeredPending = $state(0);
	let registeredBusy = $state(0);
	let slow = $state(false);
	let finishedAfterSlow = $state(false);
	let childFailed = $state(false);

	const childRetries = new SvelteSet<() => void>();

	setReportPatienceContext({
		registerPending(isBusy) {
			if (isBusy) {
				registeredBusy += 1;
			} else {
				if (registeredPending === 0) {
					childFailed = false;
					finishedAfterSlow = false;
				}
				registeredPending += 1;
			}
			let released = false;
			return (succeeded) => {
				if (released) return;
				released = true;
				if (isBusy) {
					registeredBusy = Math.max(0, registeredBusy - 1);
				} else {
					registeredPending = Math.max(0, registeredPending - 1);
				}
				if (succeeded === false) childFailed = true;
			};
		},
		registerRetry(retry) {
			childRetries.add(retry);
			return () => {
				childRetries.delete(retry);
			};
		},
	});

	const isBusy = $derived(busy || registeredBusy > 0);
	const isLoading = $derived(loading || registeredPending > 0 || isBusy);
	const hasRetry = $derived(failed && Boolean(onRetry || childRetries.size > 0));

	let lastScope: string | undefined;

	$effect(() => {
		const currentScope = scope;
		if (lastScope === undefined) {
			lastScope = currentScope;
			return;
		}
		if (currentScope === lastScope) return;
		lastScope = currentScope;
		slow = false;
		finishedAfterSlow = false;
		childFailed = false;
	});

	$effect(() => {
		const active = isLoading;
		const hasFailed = failed;
		const hasChildFailed = childFailed;
		const delay = Math.max(0, slowAfterMs);
		if (!active) {
			if (untrack(() => slow)) {
				finishedAfterSlow = !hasFailed && !hasChildFailed;
				slow = false;
			} else if (hasFailed) {
				finishedAfterSlow = false;
			}
			return;
		}
		finishedAfterSlow = false;
		if (untrack(() => slow)) return;
		if (delay === 0) {
			slow = true;
			return;
		}
		const timer = setTimeout(() => {
			slow = true;
		}, delay);
		return () => clearTimeout(timer);
	});

	const stage = $derived<ReportPatienceStage>(
		isBusy
			? 'busy'
			: isLoading
				? slow
					? 'slow'
					: 'loading'
				: finishedAfterSlow && !failed
					? 'done'
					: 'idle',
	);

	const announcement = $derived.by(() => {
		if (stage === 'busy') return labels.busy ?? labels.slow;
		if (stage === 'slow') return labels.slow;
		if (stage === 'loading') return labels.loading;
		if (stage === 'done') return labels.done ?? '';
		return '';
	});

	function handleTryAgain(): void {
		onRetry?.();
		for (const retry of [...childRetries]) {
			retry();
		}
	}
</script>

<div class={cn('report-patience', className)} data-slot="report-patience" data-stage={stage}>
	<div class="sr-only" data-slot="report-patience-live">
		<p role="status" aria-live="polite">{announcement}</p>
	</div>

	{#if showPatienceNotice && (stage === 'slow' || stage === 'busy')}
		<div class="patience-notice" data-slot="report-patience-notice" aria-busy="true">
			<StateNotice
				presentation="card"
				tone="neutral"
				title={stage === 'busy' ? (labels.busy ?? labels.slow) : labels.slow}
			>
				{#snippet meta()}
					<LoadingSpinner active={true} />
				{/snippet}
			</StateNotice>
		</div>
	{/if}

	{@render children?.()}

	{#if retryWaitMessage}
		<p class="patience-wait text-small text-muted-foreground" role="status" aria-live="polite" data-slot="report-retry-wait">
			{retryWaitMessage}
		</p>
	{:else if hasRetry}
		<div class="try-again" data-slot="report-try-again">
			<StateNotice
				role="status"
				aria-live="polite"
				presentation="card"
				tone="warning"
				title={labels.retryTitle}
				body={labels.retryBody}
			>
				{#snippet action()}
					<Button
						type="button"
						size="sm"
						class="min-h-11 min-w-11"
						onclick={handleTryAgain}
						data-slot="report-retry-button"
					>
						{labels.retryAction}
					</Button>
				{/snippet}
			</StateNotice>
		</div>
	{/if}
</div>

<style>
	.report-patience {
		min-inline-size: 0;
	}
	.patience-notice {
		margin-block-end: var(--space-card-gap);
	}
	.patience-wait {
		margin-block: var(--space-card-gap) 0;
	}
	.try-again {
		position: sticky;
		inset-block-end: max(var(--space-card-gap), env(safe-area-inset-bottom));
		z-index: var(--z-content);
		margin-block-start: var(--space-card-gap);
	}
</style>
