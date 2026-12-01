<!--
  Expandable methodology card ("How we measure") built on Collapsible, ChevronToggle,
  and Separator. Supports structured key-value methodology fields, optional nested
  technical notes disclosure, heading permalinks, and freeform body content.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface MethodCardField {
		/** Stable identifier for keying rows. */
		key?: string;
		/** Field label (for example `"Formula"`, `"Source"`, `"Minimum sample"`). */
		label: string;
		/** Field value text. */
		value?: string;
		/** Optional ISO datetime attribute when the value represents a date or timestamp. */
		datetime?: string;
		/** Optional custom value snippet rendered alongside or instead of `value`. */
		content?: Snippet;
	}

	export interface MethodCardNote {
		/** Optional heading/term for the technical note. */
		label?: string;
		/** Body text of the technical note. */
		text: string;
	}

	export interface MethodCardProps {
		/** Optional anchor id for the heading and permalink. */
		id?: string;
		/** Visible methodology heading supplied by the consumer. */
		title: string;
		/** Heading element level. Defaults to `3`. */
		headingLevel?: 2 | 3 | 4;
		/** Optional concise summary rendered beneath the heading trigger. */
		summary?: string;
		/** Open state of the methodology disclosure. Supports `bind:open`. Defaults to `false`. */
		open?: boolean;
		/** Callback invoked when open state changes. */
		onOpenChange?: (open: boolean) => void;
		/** Draws a decorative separator above the card. Defaults to `false`. */
		showSeparator?: boolean;
		/** Localized permalink prefix; renders `HeadingPermalink` when paired with `id`. */
		permalinkLabel?: string;
		/** Optional structured key-value methodology fields. */
		fields?: readonly MethodCardField[];
		/** Optional heading for a nested technical notes disclosure. */
		notesTitle?: string;
		/** Technical notes rendered inside the nested disclosure when `notesTitle` is set. */
		notes?: readonly MethodCardNote[];
		/** Open state of the nested notes disclosure. Supports `bind:notesOpen`. Defaults to `false`. */
		notesOpen?: boolean;
		/** Callback invoked when the nested notes disclosure open state changes. */
		onNotesOpenChange?: (open: boolean) => void;
		/** Optional freeform body snippet rendered inside the expanded methodology content. */
		children?: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	import ChevronToggle from '../brand/ChevronToggle.svelte';
	import HeadingPermalink from '../brand/HeadingPermalink.svelte';
	import { cn } from '../cn/index.js';
	import * as Collapsible from '../primitives/collapsible/index.js';
	import Separator from '../primitives/separator/separator.svelte';

	let {
		id,
		title,
		headingLevel = 3,
		summary,
		open = $bindable(false),
		onOpenChange,
		showSeparator = false,
		permalinkLabel,
		fields = [],
		notesTitle,
		notes = [],
		notesOpen = $bindable(false),
		onNotesOpenChange,
		children,
		class: className,
	}: MethodCardProps = $props();

	const uid = $props.id();
	const headingId = $derived(id ?? `${uid}-method`);
	const titleId = $derived(`${headingId}-title`);
	const summaryId = $derived(`${headingId}-summary`);
	const notesId = $derived(`${headingId}-notes`);
	const notesTitleId = $derived(`${notesId}-title`);
	const headingTag = $derived(`h${headingLevel}` as 'h2' | 'h3' | 'h4');
	const notesHeadingTag = $derived(headingLevel < 4 ? (`h${headingLevel + 1}` as 'h3' | 'h4') : 'h4');

	function handleOpenChange(next: boolean): void {
		open = next;
		onOpenChange?.(next);
	}

	function handleNotesOpenChange(next: boolean): void {
		notesOpen = next;
		onNotesOpenChange?.(next);
	}
</script>

<div class={cn('method-card-item', className)} data-slot="method-card" data-open={open ? 'true' : 'false'}>
	{#if showSeparator}
		<Separator decorative class="my-2 print:hidden" />
	{/if}
	<section class="method-card" aria-labelledby={titleId}>
		<Collapsible.Root {open} onOpenChange={handleOpenChange} data-method-disclosure={headingId}>
			<svelte:element this={headingTag} id={headingId} aria-labelledby={titleId} class="method-card-title">
				<Collapsible.Trigger
					class="method-card-trigger inline-flex min-h-11 max-w-full items-baseline gap-2 text-start print:min-h-0"
					aria-describedby={summary ? summaryId : undefined}
				>
					<span id={titleId}>{title}</span>
					<ChevronToggle {open} direction="right" size="sm" class="shrink-0 print:hidden" />
				</Collapsible.Trigger>
				{#if id && permalinkLabel}
					<HeadingPermalink target={id} label={permalinkLabel} />
				{/if}
			</svelte:element>

			{#if summary}
				<p id={summaryId} class="method-card-summary" data-slot="method-card-summary">{summary}</p>
			{/if}

			<Collapsible.Content>
				<div class="method-card-body" data-slot="method-card-body">
					{#if children}
						<div class="method-card-prose">{@render children()}</div>
					{/if}

					{#if fields.length > 0}
						<dl class="method-card-fields" data-slot="method-card-fields">
							{#each fields as field, index (field.key ?? `${field.label}-${index}`)}
								<div class="method-card-field">
									<dt>{field.label}</dt>
									<dd>
										{#if field.datetime && field.value}
											<time datetime={field.datetime}>{field.value}</time>
										{:else if field.value}
											{field.value}
										{/if}
										{#if field.content}
											{@render field.content()}
										{/if}
									</dd>
								</div>
							{/each}
						</dl>
					{/if}

					{#if notesTitle && notes.length > 0}
						<div class="method-card-notes-section" data-slot="method-card-notes">
							<Collapsible.Root
								open={notesOpen}
								onOpenChange={handleNotesOpenChange}
								data-method-disclosure={notesId}
							>
								<svelte:element
									this={notesHeadingTag}
									id={notesId}
									aria-labelledby={notesTitleId}
									class="method-card-notes-heading"
								>
									<Collapsible.Trigger
										class="method-card-trigger inline-flex min-h-11 max-w-full items-baseline gap-2 text-start print:min-h-0"
									>
										<span id={notesTitleId}>{notesTitle}</span>
										<ChevronToggle
											open={notesOpen}
											direction="right"
											size="sm"
											class="shrink-0 print:hidden"
										/>
									</Collapsible.Trigger>
								</svelte:element>
								<Collapsible.Content>
									<dl class="method-card-notes-list">
										{#each notes as note, index (index)}
											<div class="method-card-note">
												{#if note.label}
													<dt>{note.label}</dt>
												{/if}
												<dd>{note.text}</dd>
											</div>
										{/each}
									</dl>
								</Collapsible.Content>
							</Collapsible.Root>
						</div>
					{/if}
				</div>
			</Collapsible.Content>
		</Collapsible.Root>
	</section>
</div>

<style>
	.method-card-item {
		min-inline-size: 0;
	}
	.method-card-title {
		margin-block: 0;
		font-size: var(--text-subheading);
		font-weight: 600;
		color: var(--foreground);
	}
	.method-card :global(.method-card-trigger) {
		border: 0;
		padding: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	.method-card :global(.method-card-trigger:focus-visible) {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
	.method-card-summary {
		margin-block: 0.375rem 0;
		color: var(--muted-foreground);
		font-size: var(--text-small);
		line-height: 1.5;
	}
	.method-card-body {
		display: grid;
		gap: 0.875rem;
		margin-block-start: 0.75rem;
	}
	.method-card-prose {
		color: var(--foreground);
		font-size: var(--text-body);
		line-height: 1.6;
	}
	.method-card-prose :global(:first-child) {
		margin-block-start: 0;
	}
	.method-card-prose :global(:last-child) {
		margin-block-end: 0;
	}
	.method-card-fields,
	.method-card-notes-list {
		display: grid;
		gap: 0.625rem;
		margin: 0;
	}
	.method-card-field dt,
	.method-card-note dt {
		font-weight: 600;
		color: var(--foreground);
		font-size: var(--text-small);
	}
	.method-card-field dd,
	.method-card-note dd {
		margin: 0.125rem 0 0;
		color: var(--muted-foreground);
		font-size: var(--text-small);
		line-height: 1.5;
	}
	.method-card-notes-section {
		padding-block-start: 0.25rem;
		border-top: 1px solid var(--border-subtle);
	}
	.method-card-notes-heading {
		margin: 0;
		font-size: var(--text-body);
		font-weight: 600;
		color: var(--foreground);
	}
</style>
