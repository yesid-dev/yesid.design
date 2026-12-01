<!--
  Standardized report loading skeletons for KPI, chart, table, answer, facts, and list
  layouts. Built on `Card` and `Skeleton`. Animates only while `busy` (`aria-busy="true"`)
  and respects `prefers-reduced-motion: reduce`.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type ReportSkeletonPreset = 'kpi' | 'chart' | 'table' | 'answer' | 'facts' | 'list';

	export interface ReportSkeletonProps {
		/** Layout preset to display. Defaults to `'kpi'`. */
		preset?: ReportSkeletonPreset;
		/** Repeating row or tile count for `kpi`, `table`, `facts`, and `list` presets. */
		rows?: number;
		/** Wraps the skeleton inside a `Card` surface. Defaults to `true`. */
		framed?: boolean;
		/** Enables loading pulse via `aria-busy="true"`. Defaults to `true`. */
		busy?: boolean;
		/** Optional accessible status label for standalone skeletons. */
		label?: string;
		/** Optional inline status snippet rendered inside the `answer` preset's evidence row. */
		status?: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import Card from '../primitives/card/card.svelte';
	import Skeleton from '../primitives/skeleton/skeleton.svelte';

	const DEFAULT_ROWS: Record<ReportSkeletonPreset, number> = {
		kpi: 3,
		chart: 1,
		table: 5,
		answer: 1,
		facts: 4,
		list: 4,
	};

	let {
		preset = 'kpi',
		rows,
		framed = true,
		busy = true,
		label,
		status,
		class: className,
	}: ReportSkeletonProps = $props();

	const count = $derived(rows ?? DEFAULT_ROWS[preset]);
	const items = $derived(Array.from({ length: Math.max(1, count) }, (_, index) => index));
</script>

{#snippet body()}
	<div
		class={cn('report-skeleton', `report-skeleton--${preset}`, !framed && className)}
		data-slot="report-skeleton"
		data-preset={preset}
		role={label ? 'status' : undefined}
		aria-label={label}
		aria-busy={busy ? 'true' : undefined}
	>
		{#if preset === 'kpi'}
			<div class="skeleton-kpi-grid" aria-hidden="true">
				{#each items as item (item)}
					<div class="skeleton-kpi-tile">
						<Skeleton class="h-3 w-24" />
						<Skeleton class="h-9 w-28" />
						<Skeleton class="h-3 w-36" />
					</div>
				{/each}
			</div>
		{:else if preset === 'chart'}
			<div class="skeleton-chart" aria-hidden="true">
				<div class="flex items-center justify-between gap-4">
					<Skeleton class="h-4 w-40" />
					<Skeleton class="h-4 w-24" />
				</div>
				<Skeleton class="h-48 w-full rounded-md" />
				<div class="flex flex-wrap gap-3">
					<Skeleton class="h-3 w-20" />
					<Skeleton class="h-3 w-24" />
					<Skeleton class="h-3 w-16" />
				</div>
			</div>
		{:else if preset === 'table'}
			<div class="skeleton-table" aria-hidden="true">
				<div class="skeleton-table-head">
					<Skeleton class="h-3.5 w-32" />
					<Skeleton class="h-3.5 w-20" />
					<Skeleton class="h-3.5 w-16" />
				</div>
				{#each items as item (item)}
					<div class="skeleton-table-row">
						<Skeleton class={cn('h-4', item % 2 === 0 ? 'w-44' : 'w-36')} />
						<Skeleton class="h-4 w-16" />
						<Skeleton class="h-4 w-12" />
					</div>
				{/each}
			</div>
		{:else if preset === 'answer'}
			<div class="skeleton-answer">
				<div class="skeleton-answer-lead" aria-hidden="true">
					<Skeleton class="h-11 w-32" />
					<div class="flex min-w-0 flex-1 flex-col gap-2">
						<Skeleton class="h-4 w-full max-w-md" />
						<Skeleton class="h-4 w-4/5 max-w-sm" />
					</div>
				</div>
				<div class="skeleton-answer-context">
					<Skeleton class="h-6 w-32" />
					{#if status}
						{@render status()}
					{:else}
						<Skeleton class="h-4 w-48" />
					{/if}
				</div>
			</div>
		{:else if preset === 'facts'}
			<div class="skeleton-facts" aria-hidden="true">
				{#each items as item (item)}
					<div class="skeleton-fact-row">
						<Skeleton class={cn('h-4', item % 2 === 0 ? 'w-36' : 'w-28')} />
						<Skeleton class="h-4 w-20" />
					</div>
				{/each}
			</div>
		{:else}
			<div class="skeleton-list" aria-hidden="true">
				{#each items as item (item)}
					<div class="skeleton-list-item">
						<Skeleton class={cn('h-4', item % 2 === 0 ? 'w-3/5' : 'w-2/3')} />
						<Skeleton class="h-3.5 w-4/5" />
					</div>
				{/each}
			</div>
		{/if}
	</div>
{/snippet}

{#if framed}
	<Card edge="neutral" textSize="inherit" class={cn('min-w-0 px-4 sm:px-6', className)}>
		{@render body()}
	</Card>
{:else}
	{@render body()}
{/if}

<style>
	.report-skeleton {
		min-inline-size: 0;
	}
	.skeleton-kpi-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(12rem, 100%), 1fr));
		gap: var(--space-card-gap);
	}
	.skeleton-kpi-tile {
		display: grid;
		gap: 0.625rem;
	}
	.skeleton-chart {
		display: grid;
		gap: 0.875rem;
	}
	.skeleton-table {
		display: grid;
		gap: 0.75rem;
	}
	.skeleton-table-head,
	.skeleton-table-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		align-items: center;
		gap: 1rem;
	}
	.skeleton-table-head {
		padding-block-end: 0.5rem;
		border-bottom: 1px solid var(--border);
	}
	.skeleton-table-row {
		min-block-size: 2rem;
	}
	.skeleton-answer {
		display: grid;
		gap: 0.875rem;
	}
	.skeleton-answer-lead {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
	}
	.skeleton-answer-context {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
	}
	.skeleton-facts {
		display: grid;
		gap: 0.75rem;
	}
	.skeleton-fact-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-block-size: 2.25rem;
		padding-block-start: 0.5rem;
		border-top: 1px solid var(--border-subtle);
	}
	.skeleton-list {
		display: grid;
		gap: 0.875rem;
	}
	.skeleton-list-item {
		display: grid;
		gap: 0.375rem;
	}
</style>
