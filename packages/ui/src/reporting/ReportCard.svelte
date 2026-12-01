<!--
  Collapsible report section card built on Card, Collapsible, ChevronToggle, Skeleton,
  and Separator. Supports standard, expandable, and disclosure layouts plus header stamp,
  loading skeleton preset, and structured footer slots.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { StampProps } from '../brand/index.js';
	import type { ReportSkeletonPreset } from './ReportSkeleton.svelte';

	export type ReportCardEdge = 'brand' | 'neutral';

	export interface ReportCardDisclosure {
		id: string;
		description?: string;
		nested?: boolean;
		initiallyOpen?: boolean;
		chevronBesideTitle?: boolean;
	}

	export interface ReportCardProps {
		/** Visible heading text supplied by the consumer. */
		title: string;
		/** Heading element level. Defaults to `2`. */
		titleLevel?: 2 | 3;
		/** Full-header disclosure mode configuration. */
		disclosure?: ReportCardDisclosure;
		/** Optional freshness/record stamp rendered in the card header. */
		stamp?: StampProps;
		/** Renders a skeleton pill in the stamp slot while metadata is loading. */
		stampPending?: boolean;
		/** Footer links slot. */
		links?: Snippet;
		/** Footer supporting evidence/note slot. */
		evidence?: Snippet;
		/** Footer trailing toggle/control slot. */
		toggle?: Snippet;
		/** Card body content. */
		children?: Snippet;
		/** Makes the card header collapsible via `Collapsible` + `ChevronToggle`. */
		expandable?: boolean;
		/** Open state for `expandable` or `disclosure` cards. Supports `bind:open`. */
		open?: boolean;
		/** Fired whenever the open state changes. */
		onOpenChange?: (open: boolean) => void;
		/** Tightens spacing in print stylesheets. */
		compactPrint?: boolean;
		/** Expands body to fill stretched card height inside grids. */
		fill?: boolean;
		/** Marks the underlying `Card` as interactive. */
		interactive?: boolean;
		/** Card border edge tone. */
		edge?: ReportCardEdge;
		/** Renders an unframed `ReportSkeleton` of this preset while loading (`aria-busy="true"`). */
		loadingPreset?: ReportSkeletonPreset;
		/** Optional CSS min-block-size reserved on the card body to hold layout height. */
		reserveHeight?: string;
		/** Stacks the header stamp below the title when the card is narrower than 32rem. */
		stampRule?: boolean;
		class?: string;
	}
</script>

<script lang="ts">
	import { ChevronToggle, Stamp } from '../brand/index.js';
	import { cn } from '../cn/index.js';
	import { Card } from '../primitives/card/index.js';
	import * as Collapsible from '../primitives/collapsible/index.js';
	import { Separator } from '../primitives/separator/index.js';
	import { Skeleton } from '../primitives/skeleton/index.js';
	import ReportSkeleton from './ReportSkeleton.svelte';

	let {
		title,
		titleLevel = 2,
		disclosure,
		stamp,
		stampPending = false,
		links,
		evidence,
		toggle,
		children,
		expandable = false,
		open = $bindable(),
		onOpenChange,
		compactPrint = false,
		fill = false,
		interactive = false,
		edge,
		loadingPreset,
		reserveHeight,
		stampRule = false,
		class: className,
	}: ReportCardProps = $props();

	const id = $props.id();
	let internalOpen = $state<boolean | undefined>(undefined);
	const expanded = $derived(
		open ?? internalOpen ?? (disclosure ? Boolean(disclosure.initiallyOpen) : true),
	);

	function handleOpenChange(next: boolean): void {
		internalOpen = next;
		open = next;
		onOpenChange?.(next);
	}
</script>

{#snippet cardFooter()}
	{#if links || evidence || toggle}
		<footer
			class="relative -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3 sm:-mx-6 sm:px-6 print:mx-0 print:px-0 print:pt-0"
			data-slot="report-card-footer"
		>
			<Separator decorative class="absolute inset-x-0 top-0 print:hidden" />
			{#if links}
				<div
					class="foot-part flex min-w-0 basis-full flex-wrap gap-x-4 gap-y-2"
					data-slot="report-foot-links"
				>
					{@render links()}
				</div>
			{/if}
			{#if evidence}
				<div class="foot-part min-w-0 grow basis-64" data-slot="report-foot-evidence">
					{@render evidence()}
				</div>
			{/if}
			{#if toggle}
				<div class="foot-part max-w-full shrink-0" data-slot="report-foot-toggle">
					{@render toggle()}
				</div>
			{/if}
		</footer>
	{/if}
{/snippet}

{#snippet body()}
	<div
		class="min-w-0"
		class:fill
		data-slot="report-card-body"
		data-report-pending={loadingPreset ? '' : undefined}
		aria-busy={loadingPreset ? 'true' : undefined}
		style:min-block-size={reserveHeight}
	>
		{#if loadingPreset}
			<ReportSkeleton preset={loadingPreset} framed={false} />
		{/if}
		{@render children?.()}
	</div>
	{@render cardFooter()}
{/snippet}

{#snippet header()}
	<header class="card-header flex min-w-0 flex-wrap items-center justify-between gap-2">
		<svelte:element
			this={titleLevel === 2 ? 'h2' : 'h3'}
			{id}
			class:expandable-title={expandable}
		>
			{#if expandable}
				<Collapsible.Trigger class="flex min-h-11 min-w-11 items-center gap-2 text-left">
					<ChevronToggle open={expanded} size="sm" class="shrink-0" />
					<span class="[overflow-wrap:normal]">{title}</span>
				</Collapsible.Trigger>
			{:else}
				{title}
			{/if}
		</svelte:element>
		{#if stamp}
			<Stamp {...stamp} />
		{:else if stampPending}
			<Skeleton busy class="h-7 w-36 max-w-full" />
		{/if}
	</header>
{/snippet}

{#snippet content()}
	<article
		aria-labelledby={id}
		data-slot="report-card"
		data-open={expandable || disclosure ? (expanded ? 'true' : 'false') : undefined}
		class="gap-4"
		class:nested={disclosure?.nested}
		class:expandable={expandable && !disclosure}
		class:compact-print={compactPrint}
		class:stamp-rule={stampRule}
	>
		{#if disclosure}
			{#if disclosure.nested}
				<Separator decorative class="absolute inset-x-0 top-0 print:hidden" />
			{/if}
			<div
				id={disclosure.id}
				class="report-disclosure"
				data-report-disclosure
				data-open={expanded ? 'true' : 'false'}
			>
				<Collapsible.Root open={expanded} onOpenChange={handleOpenChange}>
					<Collapsible.Trigger class="grid min-h-11 w-full content-center gap-2 text-left">
						<span
							{id}
							class="disclosure-title"
							class:beside-title={disclosure.chevronBesideTitle}
						>
							<span>{title}</span>
							<ChevronToggle open={expanded} class="ms-auto shrink-0" />
						</span>
						{#if disclosure.description}
							<span class="disclosure-description">{disclosure.description}</span>
						{/if}
					</Collapsible.Trigger>
					<Collapsible.Content>
						<div class="min-w-0 pt-3" data-slot="report-disclosure-content">
							{#if loadingPreset}
								<ReportSkeleton preset={loadingPreset} framed={false} />
							{/if}
							{@render children?.()}
						</div>
					</Collapsible.Content>
				</Collapsible.Root>
			</div>
			{#if expanded}{@render cardFooter()}{/if}
		{:else if expandable}
			<Collapsible.Root open={expanded} onOpenChange={handleOpenChange}>
				{@render header()}
				<Collapsible.Content>
					<div
						class="disclosure mt-4 min-w-0 gap-4"
						class:fill
						data-slot="report-disclosure-content"
						aria-busy={loadingPreset ? 'true' : undefined}
					>
						{#if loadingPreset}
							<ReportSkeleton preset={loadingPreset} framed={false} />
						{/if}
						{@render children?.()}
					</div>
				</Collapsible.Content>
			</Collapsible.Root>
			{#if expanded}{@render cardFooter()}{/if}
		{:else}
			{@render header()}
			{@render body()}
		{/if}
	</article>
{/snippet}

{#if disclosure?.nested}
	{@render content()}
{:else}
	<Card
		{edge}
		interactive={interactive || expandable || Boolean(disclosure)}
		textSize="inherit"
		class={cn('min-w-0 px-4 sm:px-6', compactPrint && 'print:p-2', className)}
		spread
	>
		{@render content()}
	</Card>
{/if}

<style>
	article {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-inline-size: 0;
	}
	h2,
	h3,
	.disclosure-title {
		margin: 0;
		font-size: var(--text-subheading);
		font-weight: 600;
		color: var(--foreground);
	}
	.fill {
		display: flex;
		flex: 1;
		flex-direction: column;
	}
	.report-disclosure {
		scroll-margin-block-start: var(--space-page-x);
	}
	.disclosure-title {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: calc(var(--space-card-gap) / 2);
		overflow-wrap: normal;
	}
	.disclosure-title.beside-title {
		flex-wrap: nowrap;
		align-items: flex-start;
	}
	.disclosure-title.beside-title > span:first-child {
		min-inline-size: 0;
	}
	.disclosure-description {
		display: grid;
		max-inline-size: var(--measure-body);
		color: var(--muted-foreground);
		font-size: var(--text-small);
	}
	.nested {
		position: relative;
		padding-block-start: calc(var(--space-card-gap) / 2);
	}
	.nested .disclosure-title {
		font-size: inherit;
	}
	footer {
		margin-block-start: auto;
	}
	.foot-part:empty,
	footer:not(:has(> .foot-part:not(:empty))) {
		display: none;
	}
	.disclosure {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
	}
	.expandable,
	.stamp-rule {
		container-type: inline-size;
	}
	@container (inline-size < 32rem) {
		.stamp-rule > header {
			flex-direction: column;
			align-items: flex-start;
		}
	}
	@container (inline-size < 9rem) {
		.expandable-title {
			font-size: var(--text-small);
		}
	}
	@media print {
		.compact-print {
			gap: calc(var(--space-card-gap) / 3);
		}
	}
</style>
