<!--
  Unified dashboard state panel for loading, empty, error, offline, and partial-data states.
  Built on StateNotice, Skeleton, Button, ChevronToggle, and LoadingSpinner. All copy is
  supplied by the consumer.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { StateNoticePresentation, StateNoticeTone } from '../feedback/index.js';

	export type EdgeStateKind = 'loading' | 'empty' | 'error' | 'offline' | 'partial';
	export type EdgeStateLayout = 'mobile' | 'desktop';
	export type EdgeStatePresentation = Exclude<StateNoticePresentation, 'pill'>;

	export interface EdgeStateProps {
		/** Lifecycle state to display. */
		kind: EdgeStateKind;
		/** Visible heading or loading status text supplied by the consumer. */
		title: string;
		/** Optional descriptive message shown beneath `title` on non-loading states. */
		body?: string;
		/** Optional override glyph; defaults to a neutral geometric marker per state kind. */
		glyph?: string;
		/** Optional semantic tone override; defaults to a tone matching `kind`. */
		tone?: StateNoticeTone;
		/** Responsive skeleton column preset. Defaults to `'mobile'`. */
		layout?: EdgeStateLayout;
		/** Presentation surface forwarded to `StateNotice`. Defaults to `'responsive'`. */
		presentation?: EdgeStatePresentation;
		/** Optional secondary metadata text (for example a formatted last-updated timestamp). */
		metaText?: string;
		/** Optional custom metadata snippet rendered in the notice header/footer. */
		meta?: Snippet;
		/** Label for the built-in retry button (paired with `onRetry`). */
		retryLabel?: string;
		/** Retry click callback. Renders a `Button` when paired with `retryLabel`. */
		onRetry?: () => void;
		/** Optional custom action snippet replacing the built-in retry button. */
		action?: Snippet;
		/** Optional trigger label for expandable technical or coverage details. */
		detailLabel?: string;
		/** Expandable detail text or snippet paired with `detailLabel`. */
		details?: string | Snippet;
		/** Controls whether the optional detail section starts open. Supports `bind:detailsOpen`. */
		detailsOpen?: boolean;
		/** Optional delay in milliseconds before revealing the loading skeleton. Defaults to `0`. */
		skeletonDelayMs?: number;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import ChevronToggle from '../brand/ChevronToggle.svelte';
	import StateNotice from '../feedback/StateNotice.svelte';
	import Button from '../primitives/button/button.svelte';
	import * as Collapsible from '../primitives/collapsible/index.js';
	import Skeleton from '../primitives/skeleton/skeleton.svelte';
	import LoadingSpinner from './LoadingSpinner.svelte';

	let {
		kind,
		title,
		body,
		glyph,
		tone,
		layout = 'mobile',
		presentation = 'responsive',
		metaText,
		meta,
		retryLabel,
		onRetry,
		action,
		detailLabel,
		details,
		detailsOpen = $bindable(false),
		skeletonDelayMs = 0,
		class: className,
	}: EdgeStateProps = $props();

	const DEFAULT_GLYPH: Record<Exclude<EdgeStateKind, 'loading'>, string> = {
		empty: '○',
		error: '◆',
		offline: '▲',
		partial: '◐',
	};

	const DEFAULT_TONE: Record<Exclude<EdgeStateKind, 'loading'>, StateNoticeTone> = {
		empty: 'neutral',
		error: 'error',
		offline: 'warning',
		partial: 'warning',
	};

	const isLoading = $derived(kind === 'loading');
	let skeletonRevealed = $state(false);

	$effect(() => {
		const active = isLoading;
		const delay = Math.max(0, skeletonDelayMs);

		if (!active) {
			skeletonRevealed = false;
			return;
		}
		if (delay === 0) {
			skeletonRevealed = true;
			return;
		}

		skeletonRevealed = false;
		const timeout = setTimeout(() => {
			skeletonRevealed = true;
		}, delay);
		return () => clearTimeout(timeout);
	});

	const resolvedGlyph = $derived(
		isLoading ? '○' : (glyph ?? DEFAULT_GLYPH[kind as Exclude<EdgeStateKind, 'loading'>]),
	);
	const resolvedTone = $derived(
		isLoading ? 'neutral' : (tone ?? DEFAULT_TONE[kind as Exclude<EdgeStateKind, 'loading'>]),
	);
	const liveRole = $derived(kind === 'error' ? 'alert' : 'status');
	const ariaLive = $derived(kind === 'error' ? 'assertive' : 'polite');
	const skeletonColumns = $derived(layout === 'desktop' ? [0, 1, 2] : [0]);
	const hasMeta = $derived(Boolean(meta || metaText));
	const hasAction = $derived(Boolean(action || (onRetry && retryLabel)));
	const hasDetails = $derived(Boolean(detailLabel && details));
</script>

{#snippet metaSlot()}
	{#if meta}
		{@render meta()}
	{:else if metaText}
		<span data-slot="edge-state-meta">{metaText}</span>
	{/if}
{/snippet}

{#snippet actionSlot()}
	{#if action}
		{@render action()}
	{:else if onRetry && retryLabel}
		<Button type="button" size="sm" class="min-h-11" onclick={onRetry} data-slot="edge-retry">
			{retryLabel}
		</Button>
	{/if}
{/snippet}

{#if isLoading}
	<div
		class={cn(
			'edge-state-skeleton rounded-lg border border-border bg-card p-4',
			layout === 'desktop' ? 'grid grid-cols-3 gap-4' : 'flex flex-col gap-3',
			!skeletonRevealed && 'edge-skeleton-pending',
			className,
		)}
		data-slot="edge-state"
		data-kind="loading"
		data-layout={layout}
		data-loading-state={skeletonRevealed ? 'visible' : 'pending'}
		role={skeletonRevealed ? 'status' : undefined}
		aria-busy={skeletonRevealed ? 'true' : undefined}
		aria-live={skeletonRevealed ? 'polite' : undefined}
		aria-hidden={skeletonRevealed ? undefined : 'true'}
	>
		<div
			class="col-span-full flex items-center gap-2 text-small text-muted-foreground"
			data-slot="edge-loading-label"
		>
			<LoadingSpinner active={skeletonRevealed} />
			<span>{title}</span>
		</div>
		{#each skeletonColumns as col (col)}
			<div class="flex flex-col gap-3" aria-hidden="true">
				<div class="flex items-center gap-2">
					<Skeleton class="size-2.5 rounded-full" />
					<Skeleton class="h-3 w-24" />
				</div>
				<div class="flex flex-col gap-2">
					<Skeleton class="h-4 w-full" />
					<Skeleton class="h-4 w-5/6" />
					<Skeleton class="h-4 w-2/3" />
					{#if layout === 'mobile'}
						<Skeleton class="h-4 w-3/4" />
						<Skeleton class="h-4 w-1/2" />
					{/if}
				</div>
			</div>
		{/each}
	</div>
{:else}
	<div
		class={cn('edge-state', className)}
		data-slot="edge-state"
		data-kind={kind}
		data-layout={layout}
	>
		<StateNotice
			{title}
			{body}
			glyph={resolvedGlyph}
			tone={resolvedTone}
			{presentation}
			role={liveRole}
			aria-live={ariaLive}
			meta={hasMeta ? metaSlot : undefined}
			action={hasAction ? actionSlot : undefined}
		/>
		{#if hasDetails && detailLabel && details}
			<Collapsible.Root bind:open={detailsOpen} class="edge-state-details">
				<Collapsible.Trigger class="edge-state-details-trigger" data-slot="edge-details-trigger">
					<ChevronToggle open={detailsOpen} size="sm" />
					<span>{detailLabel}</span>
				</Collapsible.Trigger>
				<Collapsible.Content>
					<div class="edge-state-details-body" data-slot="edge-details-body">
						{#if typeof details === 'string'}
							<p>{details}</p>
						{:else}
							{@render details()}
						{/if}
					</div>
				</Collapsible.Content>
			</Collapsible.Root>
		{/if}
	</div>
{/if}

<style>
	.edge-skeleton-pending {
		visibility: hidden;
	}
	.edge-state {
		display: grid;
		gap: 0.5rem;
		min-inline-size: 0;
	}
	.edge-state :global(.edge-state-details) {
		min-inline-size: 0;
	}
	.edge-state :global(.edge-state-details-trigger) {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-block-size: var(--size-tap-min);
		padding-inline: 0.25rem;
		border: 0;
		background: transparent;
		color: var(--muted-foreground);
		font-family: var(--font-body);
		font-size: var(--text-small);
		cursor: pointer;
	}
	.edge-state :global(.edge-state-details-trigger:hover) {
		color: var(--foreground);
	}
	.edge-state :global(.edge-state-details-trigger:focus-visible) {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
	.edge-state-details-body {
		padding: 0.75rem 1rem;
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		background: var(--card);
		color: var(--muted-foreground);
		font-size: var(--text-small);
		line-height: 1.5;
	}
	.edge-state-details-body p {
		margin: 0;
	}
</style>
