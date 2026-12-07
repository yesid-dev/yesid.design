<!--
  Categorized information card with header label, optional category badge/meta, and body
  snippet. Supports plain borderless mode and code-block presentation.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type TypedInfoCardKind =
		| 'definition'
		| 'formula'
		| 'code'
		| 'caveat'
		| 'exclusion'
		| 'process'
		| 'note';

	export interface TypedInfoCardProps {
		/** Visual category determining the accent token and default icon. Defaults to `'note'`. */
		kind?: TypedInfoCardKind;
		/** Visible category or heading label supplied by the consumer. */
		label: string;
		/** Heading element level for the card title. Defaults to `3`. */
		headingLevel?: 2 | 3 | 4;
		/** Optional badge or metadata string/snippet rendered alongside the header. */
		meta?: string | Snippet;
		/** Optional custom icon snippet overriding the default category icon. */
		icon?: Snippet;
		/** Removes card chrome and category pill styling for inline prose placement. */
		plain?: boolean;
		/** Source code text when `kind === 'code'`. */
		code?: string;
		/** Optional language tag shown on the code panel header when `kind === 'code'`. */
		language?: string;
		/** Optional accessible region label for the scrollable code area when `kind === 'code'`. */
		codeAriaLabel?: string;
		/** Body content snippet. */
		children?: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	import BanIcon from '@lucide/svelte/icons/ban';
	import BookOpenIcon from '@lucide/svelte/icons/book-open';
	import NotebookTextIcon from '@lucide/svelte/icons/notebook-text';
	import SigmaIcon from '@lucide/svelte/icons/sigma';
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
	import WorkflowIcon from '@lucide/svelte/icons/workflow';
	import CodeBlock from '../brand/CodeBlock.svelte';
	import { cn } from '../cn/index.js';

	let {
		kind = 'note',
		label,
		headingLevel = 3,
		meta,
		icon,
		plain = false,
		code,
		language,
		codeAriaLabel,
		children,
		class: className,
	}: TypedInfoCardProps = $props();

	const headingTag = $derived(`h${headingLevel}` as 'h2' | 'h3' | 'h4');
</script>

{#if kind === 'code'}
	<div
		class={cn('typed-info-card typed-info-card--code', className)}
		data-slot="typed-info-card"
		data-kind={kind}
	>
		<CodeBlock title={label} {language} code={code ?? ''}>
			{#if children}
				{@render children()}
			{:else}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<pre
					tabindex="0"
					role={codeAriaLabel ? 'region' : undefined}
					aria-label={codeAriaLabel}><code>{code ?? ''}</code></pre>
			{/if}
		</CodeBlock>
	</div>
{:else}
	<div
		class={cn('typed-info-card typed-info-card--normal', plain && 'plain', className)}
		data-slot="typed-info-card"
		data-kind={kind}
	>
		<header class="typed-info-header" class:typed-info-header--plain={plain}>
			{#if meta}
				<div class="typed-info-meta" data-slot="typed-info-meta">
					{#if typeof meta === 'string'}
						<span>{meta}</span>
					{:else}
						{@render meta()}
					{/if}
				</div>
			{/if}

			{#if plain}
				<svelte:element this={headingTag} class="typed-info-plain-heading">
					{label}
				</svelte:element>
			{:else}
				<svelte:element
					this={headingTag}
					class="typed-info-badge"
					data-slot="typed-info-badge"
				>
					{#if icon}
						{@render icon()}
					{:else if kind === 'definition'}
						<BookOpenIcon size={16} strokeWidth={2} aria-hidden="true" />
					{:else if kind === 'formula'}
						<SigmaIcon size={16} strokeWidth={2} aria-hidden="true" />
					{:else if kind === 'exclusion'}
						<BanIcon size={16} strokeWidth={2} aria-hidden="true" />
					{:else if kind === 'caveat'}
						<TriangleAlertIcon size={16} strokeWidth={2} aria-hidden="true" />
					{:else if kind === 'process'}
						<WorkflowIcon size={16} strokeWidth={2} aria-hidden="true" />
					{:else}
						<NotebookTextIcon size={16} strokeWidth={2} aria-hidden="true" />
					{/if}
					<span>{label}</span>
				</svelte:element>
			{/if}
		</header>

		<div class="typed-info-body" data-slot="typed-info-body">
			{@render children?.()}
		</div>
	</div>
{/if}

<style>
	.typed-info-card {
		min-inline-size: 0;
	}
	.typed-info-card--normal {
		--info-accent: var(--muted-foreground);
		display: flex;
		min-block-size: 7rem;
		flex-direction: column;
		gap: 0.875rem;
		padding: 1rem 1.125rem 1.25rem;
		border: 1px solid color-mix(in srgb, var(--info-accent) 42%, var(--border) 58%);
		border-radius: var(--radius-lg);
		background: var(--card);
	}
	.typed-info-card[data-kind='definition'] {
		--info-accent: var(--signal-lunar);
	}
	.typed-info-card[data-kind='formula'] {
		--info-accent: var(--signal-proceed);
	}
	.typed-info-card[data-kind='exclusion'] {
		--info-accent: var(--destructive);
	}
	.typed-info-card[data-kind='caveat'] {
		--info-accent: var(--accent-text);
	}
	.typed-info-card[data-kind='process'] {
		--info-accent: var(--primary);
	}
	.typed-info-card[data-kind='note'] {
		--info-accent: var(--muted-foreground);
	}
	.typed-info-card--normal.plain {
		min-block-size: 0;
		gap: 0.5rem;
		padding: 0;
		border: 0;
		background: none;
	}
	.typed-info-header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.typed-info-header:not(:has(.typed-info-meta)) {
		justify-content: flex-end;
	}
	.typed-info-header--plain {
		justify-content: space-between;
		flex-direction: row-reverse;
	}
	.typed-info-header--plain:not(:has(.typed-info-meta)) {
		justify-content: flex-start;
		flex-direction: row;
	}
	.typed-info-meta {
		color: var(--muted-foreground);
		font-family: var(--font-mono);
		font-size: var(--text-caption);
		line-height: 1.4;
	}
	.typed-info-plain-heading {
		margin: 0;
		font-size: var(--text-subheading);
		font-weight: 600;
		color: var(--foreground);
	}
	.typed-info-badge {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0;
		padding: 0.375rem 0.625rem;
		border: 1px solid color-mix(in srgb, var(--info-accent) 50%, var(--border) 50%);
		border-radius: var(--radius-pill);
		background: color-mix(in srgb, var(--info-accent) 12%, var(--card) 88%);
		color: color-mix(in srgb, var(--info-accent) 75%, var(--foreground) 25%);
		font-family: var(--font-mono);
		font-size: var(--text-caption);
		font-weight: 600;
		line-height: 1;
		letter-spacing: var(--tracking-wide);
		text-transform: uppercase;
	}
	.typed-info-body {
		color: var(--foreground);
		font-size: var(--text-body);
		line-height: 1.65;
		overflow-wrap: anywhere;
	}
	.typed-info-body :global(:first-child) {
		margin-block-start: 0;
	}
	.typed-info-body :global(:last-child) {
		margin-block-end: 0;
	}
	.typed-info-card--code pre {
		font-size: var(--text-reading-code);
		line-height: 1.6;
	}
	@media (min-width: 64rem) {
		.typed-info-card--code pre {
			font-size: var(--text-reading-code-desktop);
		}
	}
</style>
