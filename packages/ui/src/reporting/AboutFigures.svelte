<!--
  Reusable dataset, coverage, and period summary card for side rails or report footers.
  Built on `ReportCard`, `DashboardGrid`, and `Skeleton`. Omits fields that carry neither
  text, links, nor waiting skeleton lines.
-->
<script lang="ts" module>
	import type { ReportCardEdge } from './ReportCard.svelte';

	export interface AboutFiguresLink {
		href: string;
		label: string;
	}

	export interface AboutFiguresField {
		/** Stable identifier used for keying the rendered list. */
		key: string;
		/** Field label (for example `"Period"`, `"Coverage"`, or `"Source"`). */
		label: string;
		/** Field value text, or `null` while loading or omitted. */
		text: string | null;
		/** Number of skeleton placeholder lines rendered while streaming. */
		waitingLines?: number;
		/** Optional single reference link. */
		link?: AboutFiguresLink;
		/** Optional multiple reference links. */
		links?: readonly AboutFiguresLink[];
	}

	export type AboutFiguresLayout = 'grid' | 'rail';

	export interface AboutFiguresProps {
		/** Card title supplied by the consumer. */
		title: string;
		/** Heading element level. Defaults to `2`. */
		titleLevel?: 2 | 3;
		/** Dataset/coverage/period fields to display. */
		fields: readonly AboutFiguresField[];
		/** `'rail'` stacks fields in one column for narrow sidebars; `'grid'` flows up to three columns. Defaults to `'grid'`. */
		layout?: AboutFiguresLayout;
		/** Tightens vertical row gap between fields. */
		compact?: boolean;
		/** Tightens print spacing on the underlying card. */
		compactPrint?: boolean;
		/** Border edge tone forwarded to `ReportCard`. */
		edge?: ReportCardEdge;
		/** Enables hover/focus elevation on the card (automatically true when links are present). */
		interactive?: boolean;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import { DashboardGrid } from '../layout/index.js';
	import { Skeleton } from '../primitives/skeleton/index.js';
	import ReportCard from './ReportCard.svelte';

	let {
		title,
		titleLevel = 2,
		fields,
		layout = 'grid',
		compact = false,
		compactPrint = false,
		edge,
		interactive = false,
		class: className,
	}: AboutFiguresProps = $props();

	const visibleFields = $derived(
		fields.filter(
			({ text, link, links, waitingLines }) =>
				Boolean(text || link || links?.length || waitingLines),
		),
	);
	const hasLinks = $derived(
		interactive || visibleFields.some(({ link, links }) => Boolean(link || links?.length)),
	);
	const minTile = $derived(layout === 'rail' ? '100%' : 'max(17rem, 30%)');
	const gridStyle = $derived(
		layout === 'rail'
			? 'row-gap: calc(var(--space-card-gap) / 2)'
			: compact
				? 'row-gap: calc(var(--space-card-gap) / 3)'
				: undefined,
	);
</script>

{#snippet reference(link: AboutFiguresLink)}
	<a class="inline-flex min-h-11 items-center text-primary underline" href={link.href}>
		{link.label}
	</a>
{/snippet}

<div class={cn('about-figures', className)} data-slot="about-figures" data-layout={layout}>
	<ReportCard
		{title}
		{titleLevel}
		class={layout === 'rail' ? 'sm:px-4' : undefined}
		{compactPrint}
		{edge}
		interactive={hasLinks}
	>
		<DashboardGrid gutter={false} {minTile} style={gridStyle}>
			{#each visibleFields as field (field.key)}
				{@const placeholders = field.waitingLines ?? 0}
				<dl class="m-0 min-w-0" data-slot="about-figures-field" data-key={field.key}>
					<dt class="font-semibold text-muted-foreground">{field.label}</dt>
					<dd class="m-0" aria-busy={placeholders > 0 ? 'true' : undefined}>
						{#if placeholders > 0}
							{#each { length: placeholders } as _, index (index)}
								<div class="flex min-h-[1lh] items-center" aria-hidden="true">
									<Skeleton
										class={cn('h-4', index === placeholders - 1 ? 'w-2/3' : 'w-full')}
									/>
								</div>
							{/each}
						{:else if field.text}
							{field.text}
						{/if}
						{#if field.links?.length}
							<div class="flex flex-wrap gap-x-4">
								{#each field.links as link (link.href)}
									{@render reference(link)}
								{/each}
							</div>
						{:else if field.link}
							{@render reference(field.link)}
						{/if}
					</dd>
				</dl>
			{/each}
		</DashboardGrid>
	</ReportCard>
</div>

<style>
	.about-figures {
		min-inline-size: 0;
	}
</style>
