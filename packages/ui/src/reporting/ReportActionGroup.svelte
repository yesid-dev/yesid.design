<!--
  Unified report action bar (Copy link, Download CSV, Cite, Print) built on
  ActionBar, ActionButton, CopyButton, Collapsible, Separator, and Sheet.
  All copy, labels, and action handlers are supplied by the consumer.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { CopyButtonResult } from '../brand/CopyButton.svelte';

	export interface ReportDownloadFile {
		/** Download URL. When omitted, renders the file label without an anchor. */
		href?: string;
		/** Visible filename or dataset description. */
		label: string;
		/** Optional `download` attribute filename or boolean. */
		download?: string | boolean;
		/** Optional column list disclosed inside the download sheet. */
		columns?: readonly string[];
		/** Pre-formatted file size string when known ahead of download. */
		size?: string | null;
	}

	export interface ReportActionGroupLabels {
		/** Accessible group name forwarded to `ActionBar`. */
		group: string;
		/** Accessible close label for the Download and Cite sheets. */
		close: string;
		/** Resting label for the Copy link button. */
		copyLink: string;
		/** Confirmed label shown after copying the link. */
		copied: string;
		/** Polite screen-reader announcement after copying the link. */
		copiedAnnouncement?: string;
		/** Label shown and announced if clipboard access fails. */
		copyFailed?: string;
		/** Readonly fallback field label if clipboard access fails. */
		copyFallbackLabel?: string;
		/** Label for the Download button. */
		download?: string;
		/** Heading inside the Download files sheet. */
		downloadSheetTitle?: string;
		/** Disclosure trigger label for file column listings. */
		columnsToggle?: string;
		/** Label for the Cite button. */
		cite?: string;
		/** Heading inside the Cite sheet. */
		citeSheetTitle?: string;
		/** Subheading above the optional `figures` snippet inside the Cite sheet. */
		citeFiguresTitle?: string;
		/** Label for the Print button. */
		print?: string;
	}

	export interface ReportActionGroupProps {
		/** URL or permalink copied by the Copy link button. Omit to hide Copy link. */
		href?: string;
		/** Consumer-owned visible and accessible labels. */
		labels: ReportActionGroupLabels;
		/** Downloadable files listed in a Sheet when clicked. */
		files?: readonly ReportDownloadFile[];
		/** Reserves the Download slot invisibly while file metadata streams in. */
		reserveDownload?: boolean;
		/** Direct download handler (renders an immediate button instead of a file sheet). */
		onDownload?: () => void;
		/** Primary citation content rendered inside the Cite sheet (for example `CiteBlock`). */
		citation?: Snippet;
		/** Optional per-figure citation list rendered beneath `citation` inside the Cite sheet. */
		figures?: Snippet;
		/** Print action handler. Omit to hide the Print button. */
		onPrint?: () => void;
		/** Disables the Print button while data is incomplete or unavailable. */
		printDisabled?: boolean;
		/** Optional accessible note describing print behavior or why printing is disabled. */
		printNote?: string;
		/** Optional callback fired when Copy link resolves. */
		onCopyLink?: (result: CopyButtonResult) => void;
		class?: string;
	}
</script>

<script lang="ts">
	import DownloadIcon from '@lucide/svelte/icons/download';
	import Link2Icon from '@lucide/svelte/icons/link-2';
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import QuoteIcon from '@lucide/svelte/icons/quote';
	import ActionBar from '../brand/ActionBar.svelte';
	import ActionButton from '../brand/ActionButton.svelte';
	import CopyButton from '../brand/CopyButton.svelte';
	import { cn } from '../cn/index.js';
	import * as Collapsible from '../primitives/collapsible/index.js';
	import Separator from '../primitives/separator/separator.svelte';
	import * as Sheet from '../primitives/sheet/index.js';

	let {
		href,
		labels,
		files = [],
		reserveDownload = false,
		onDownload,
		citation,
		figures,
		onPrint,
		printDisabled = false,
		printNote,
		onCopyLink,
		class: className,
	}: ReportActionGroupProps = $props();

	const uid = $props.id();
	const figuresId = `${uid}-figures`;
	const printNoteId = `${uid}-print`;

	const hasDownload = $derived(Boolean(onDownload || files.length > 0 || reserveDownload));
	const visibleActionCount = $derived(
		(href ? 1 : 0) + (hasDownload ? 1 : 0) + (citation ? 1 : 0) + (onPrint ? 1 : 0),
	);
	const evenMobile = $derived(visibleActionCount >= 4);
</script>

{#snippet columnList(columns: readonly string[])}
	<ul class="mt-1 list-disc ps-5 text-small text-muted-foreground">
		{#each columns as column, index (index)}
			<li>{column}</li>
		{/each}
	</ul>
{/snippet}

<div class={cn('report-action-group', className)} data-slot="report-action-group">
	<ActionBar
		label={labels.group}
		layout={evenMobile ? 'even-mobile' : 'wrap'}
		class="report-action-bar lg:w-max"
	>
		{#if href}
			<CopyButton
				size="compact"
				text={href}
				label={labels.copyLink}
				copiedLabel={labels.copied}
				announcement={labels.copiedAnnouncement}
				failedLabel={labels.copyFailed}
				fallbackLabel={labels.copyFallbackLabel}
				onCopy={onCopyLink}
			>
				{#snippet icon()}<Link2Icon aria-hidden="true" />{/snippet}
			</CopyButton>
		{/if}

		{#if onDownload && labels.download}
			<ActionButton size="compact" onclick={onDownload} data-slot="report-download-action">
				{#snippet icon()}<DownloadIcon aria-hidden="true" />{/snippet}
				{labels.download}
			</ActionButton>
		{:else if files.length > 0 && labels.download}
			<Sheet.Root>
				<Sheet.Trigger>
					{#snippet child({ props })}
						<ActionButton {...props} size="compact" data-slot="report-download-trigger">
							{#snippet icon()}<DownloadIcon aria-hidden="true" />{/snippet}
							{labels.download}
						</ActionButton>
					{/snippet}
				</Sheet.Trigger>
				<Sheet.Content
					side={{ base: 'bottom', md: 'center' }}
					showCloseButton={true}
					closeLabel={labels.close}
					class="max-h-[90dvh]"
				>
					<Sheet.Header class="shrink-0">
						<Sheet.Title>
							{labels.downloadSheetTitle ?? labels.download}
						</Sheet.Title>
					</Sheet.Header>
					<Sheet.Body class="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
						<ul
							class="grid min-w-0 gap-1 wrap-break-word"
							role="list"
							data-slot="download-files"
						>
							{#each files as file, index (index)}
								<li class="min-w-0" data-slot="download-file">
									<div class="flex min-w-0 flex-wrap items-center justify-between gap-x-4">
										{#if file.href}
											<a
												class="inline-flex min-h-11 min-w-0 items-center text-primary underline"
												href={file.href}
												download={file.download ?? true}
											>
												{file.label}
											</a>
										{:else}
											<p class="m-0 inline-flex min-h-11 items-center">{file.label}</p>
										{/if}
										{#if file.size}
											<span
												class="shrink-0 font-mono text-caption text-muted-foreground tabular-nums"
												data-slot="download-file-size"
											>
												{file.size}
											</span>
										{/if}
									</div>
									{#if file.columns?.length && labels.columnsToggle}
										<Collapsible.Root>
											<Collapsible.Trigger
												class="min-h-11 cursor-pointer border-0 bg-transparent p-0 text-start text-small text-muted-foreground underline"
											>
												{labels.columnsToggle}
												<span class="sr-only"> {file.label}</span>
											</Collapsible.Trigger>
											<Collapsible.Content>
												{@render columnList(file.columns)}
											</Collapsible.Content>
										</Collapsible.Root>
									{/if}
								</li>
							{/each}
						</ul>
					</Sheet.Body>
				</Sheet.Content>
			</Sheet.Root>
		{:else if reserveDownload && labels.download}
			<ActionButton size="compact" class="invisible" aria-hidden="true" disabled>
				{#snippet icon()}<DownloadIcon aria-hidden="true" />{/snippet}
				{labels.download}
			</ActionButton>
		{/if}

		{#if citation && labels.cite}
			<Sheet.Root>
				<Sheet.Trigger>
					{#snippet child({ props })}
						<ActionButton {...props} size="compact" data-slot="report-cite-trigger">
							{#snippet icon()}<QuoteIcon aria-hidden="true" />{/snippet}
							{labels.cite}
						</ActionButton>
					{/snippet}
				</Sheet.Trigger>
				<Sheet.Content
					side={{ base: 'bottom', md: 'center' }}
					showCloseButton={true}
					closeLabel={labels.close}
					style="--sheet-center-width: 48rem"
					class="max-h-[90dvh]"
				>
					<Sheet.Header class="shrink-0">
						<Sheet.Title>
							{labels.citeSheetTitle ?? labels.cite}
						</Sheet.Title>
					</Sheet.Header>
					<Sheet.Body class="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
						<div
							class="group/cite grid min-w-0 gap-6 wrap-break-word"
							data-slot="cite-sheet-body"
							data-cite-window=""
						>
							<div class="grid min-w-0 gap-4" data-slot="cite-page">
								{@render citation()}
							</div>
							{#if figures}
								<section
									class="grid min-w-0 gap-4"
									aria-labelledby={labels.citeFiguresTitle ? figuresId : undefined}
									data-slot="cite-figures"
								>
									<Separator decorative />
									{#if labels.citeFiguresTitle}
										<h3 id={figuresId} class="m-0 text-body font-semibold">
											{labels.citeFiguresTitle}
										</h3>
									{/if}
									{@render figures()}
								</section>
							{/if}
						</div>
					</Sheet.Body>
				</Sheet.Content>
			</Sheet.Root>
		{/if}

		{#if onPrint && labels.print}
			<ActionButton
				size="compact"
				onclick={onPrint}
				disabled={printDisabled}
				title={printNote}
				aria-describedby={printNote ? printNoteId : undefined}
				data-slot="report-print-action"
			>
				{#snippet icon()}<PrinterIcon aria-hidden="true" />{/snippet}
				{labels.print}
			</ActionButton>
		{/if}
	</ActionBar>

	{#if onPrint && printNote}
		<span id={printNoteId} class="sr-only">{printNote}</span>
	{/if}
</div>

<style>
	.report-action-group :global(
		[data-slot='action-bar'].report-action-bar [data-slot='action-button'] .action-button-label
	) {
		overflow-wrap: normal;
		word-break: normal;
	}
	.report-action-group :global([data-slot='action-bar'].report-action-bar > :not(.sr-only)) {
		min-inline-size: min-content;
		max-inline-size: 100%;
	}
</style>
