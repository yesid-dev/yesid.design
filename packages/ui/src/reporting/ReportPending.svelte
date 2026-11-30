<!--
  Progressive loading feedback block for a single report card or section.
  Displays an optional standardized skeleton and a `LoadingSpinner` with wording
  that escalates cleanly after `slowAfterMs`, coordinating with an enclosing
  `ReportPatience` when present.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ReportSkeletonPreset } from './ReportSkeleton.svelte';

	export interface ReportPendingLabels {
		/** Immediate loading text rendered on the first frame. */
		loading: string;
		/** Escalated patience text shown after `slowAfterMs`. Defaults to `loading`. */
		stillLoading?: string;
		/** Text shown when `busy` is true. Defaults to `stillLoading ?? loading`. */
		busy?: string;
	}

	export interface ReportPendingProps {
		/** Consumer-owned progressive loading copy. */
		labels: ReportPendingLabels;
		/** Indicates waiting on a busy queue or slot. Defaults to `false`. */
		busy?: boolean;
		/** Milliseconds before escalating from `labels.loading` to `labels.stillLoading`. Defaults to `3000`. */
		slowAfterMs?: number;
		/** Optional `ReportSkeleton` preset rendered above the status line. */
		preset?: ReportSkeletonPreset;
		/** Repeating row/tile count forwarded to `ReportSkeleton`. */
		rows?: number;
		/** Places the status line inline inside the `answer` preset's context row. */
		inlineAnswerStatus?: boolean;
		/** Optional custom skeleton snippet replacing `preset`. */
		skeleton?: Snippet;
		/** Optional retry handler registered with an enclosing `ReportPatience`. */
		onRetry?: () => void;
		class?: string;
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { cn } from '../cn/index.js';
	import { LoadingSpinner } from '../dashboard/index.js';
	import { getReportPatienceContext } from './patience-context.js';
	import ReportSkeleton from './ReportSkeleton.svelte';

	let {
		labels,
		busy = false,
		slowAfterMs = 3000,
		preset,
		rows,
		inlineAnswerStatus = false,
		skeleton,
		onRetry,
		class: className,
	}: ReportPendingProps = $props();

	const patience = getReportPatienceContext();
	let late = $state(false);

	const inlineWords = $derived(!skeleton && preset === 'answer' && inlineAnswerStatus);
	const words = $derived(
		busy
			? (labels.busy ?? labels.stillLoading ?? labels.loading)
			: late
				? (labels.stillLoading ?? labels.loading)
				: labels.loading,
	);

	$effect(() => {
		const delay = Math.max(0, slowAfterMs);
		late = false;
		if (delay === 0) {
			late = true;
			return;
		}
		const timer = setTimeout(() => {
			late = true;
		}, delay);
		return () => clearTimeout(timer);
	});

	onMount(() => {
		const release = patience?.registerPending(busy);
		return () => {
			release?.();
		};
	});

	$effect(() => {
		if (!patience || !onRetry) return;
		return patience.registerRetry(onRetry);
	});
</script>

<div
	class={cn('report-pending', className)}
	aria-busy="true"
	data-slot="report-pending"
	data-pending-stage={busy ? 'busy' : late ? 'slow' : 'loading'}
>
	{#snippet pendingWords()}
		<div
			class={inlineWords ? 'pending-evidence' : 'pending-words'}
			role={patience ? undefined : 'status'}
			aria-live={patience ? undefined : 'polite'}
			data-slot="report-pending-words"
		>
			<LoadingSpinner active={true} />
			<span>{words}</span>
		</div>
	{/snippet}

	{#if skeleton}
		{@render skeleton()}
	{:else if preset}
		<ReportSkeleton
			{preset}
			{rows}
			framed={false}
			status={inlineWords ? pendingWords : undefined}
		/>
	{/if}

	{#if !inlineWords}
		{@render pendingWords()}
	{/if}
</div>

<style>
	.report-pending {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 0.5rem;
		min-inline-size: 0;
	}
	.pending-words {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		min-block-size: 1.375rem;
		max-inline-size: var(--measure-body);
		margin: 0;
		font-size: var(--text-small);
		line-height: 1.375rem;
		color: var(--muted-foreground);
	}
	.pending-evidence {
		display: inline-flex;
		align-items: flex-start;
		gap: 0.5rem;
		min-inline-size: 0;
		font-size: var(--text-small);
		line-height: 1.375rem;
		color: var(--muted-foreground);
	}
	.pending-words :global([data-slot='loading-spinner']),
	.pending-evidence :global([data-slot='loading-spinner']) {
		margin-block-start: 0.25rem;
	}
</style>
