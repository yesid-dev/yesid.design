<!--
  Answer-first report header combining a primary KPI figure and headline (`AnswerLead`),
  optional freshness stamp, comparison delta, supporting counts/evidence, and action controls.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { StampProps } from '../brand/index.js';

	export interface ReportAnswerEvidence {
		/** Pre-formatted sample or supporting count line supplied by the consumer. */
		sample?: string;
		/** Optional coverage summary line. */
		coverage?: string;
		/** Optional additional context or caveat note. */
		note?: string;
	}

	export interface ReportAnswerProps {
		/** Primary KPI figure string, or `null` when absent. */
		value: string | null;
		/** Answer-first headline sentence accompanying the figure. */
		sentence: string;
		/** Rendered in place of the figure when `value === null`. */
		absent?: Snippet;
		/** Optional custom statement snippet replacing the default `AnswerLead`. */
		statement?: Snippet;
		/** Optional record or live freshness stamp displayed in the context area. */
		stamp?: StampProps;
		/** Optional comparison delta text (for example `"+2.4 pts vs prior window"`). */
		comparison?: string;
		/** Optional supporting counts, coverage, and caveat text. */
		evidence?: ReportAnswerEvidence;
		/** Optional extra metadata snippet rendered inside the evidence block. */
		meta?: Snippet;
		/** Optional action bar snippet (such as `ReportActionGroup`). */
		actions?: Snippet;
		/** Keeps the context row full width below the statement even without a comparison line. */
		fullWidthContext?: boolean;
		/** Gives a long statement the full first row, placing stamp and actions on the row beneath. */
		fullStatement?: boolean;
		/** Visual figure scale passed to `AnswerLead`. Defaults to `'lg'`. */
		size?: 'md' | 'lg';
		class?: string;
	}
</script>

<script lang="ts">
	import { AnswerLead, Stamp } from '../brand/index.js';
	import { cn } from '../cn/index.js';

	let {
		value,
		sentence,
		absent,
		statement,
		stamp,
		comparison,
		evidence,
		meta,
		actions,
		fullWidthContext = false,
		fullStatement = false,
		size = 'lg',
		class: className,
	}: ReportAnswerProps = $props();

	const hasEvidence = $derived(
		Boolean(evidence?.sample || evidence?.coverage || evidence?.note || meta),
	);
	const secondRow = $derived(Boolean(comparison || hasEvidence));
	const hasContext = $derived(Boolean(stamp || secondRow));
	const aside = $derived(Boolean(stamp) && (Boolean(actions) || !secondRow));
</script>

<div class={cn('report-answer', className)} data-slot="report-answer">
	<div
		class="answer-grid"
		class:has-actions={Boolean(actions)}
		class:has-statement={Boolean(statement)}
		class:full-statement={fullStatement}
		class:aside
		class:one-row={!secondRow}
		class:bare={!hasContext}
		class:short-context={!comparison && !fullWidthContext && value !== null}
	>
		<div class="answer-statement" data-slot="report-answer-statement">
			{#if statement}
				{@render statement()}
			{:else}
				<AnswerLead
					{value}
					{sentence}
					{absent}
					{size}
					layout={value === null ? 'fit' : undefined}
				/>
			{/if}
		</div>

		{#if hasContext}
			<div class="answer-context" data-slot="report-answer-context">
				{#if stamp}
					<span class="answer-stamp" data-slot="report-answer-stamp">
						<Stamp {...stamp} />
					</span>
				{/if}
				{#if secondRow}
					<div class="answer-details">
						{#if comparison}
							<p class="answer-comparison" data-slot="report-answer-comparison">
								{comparison}
							</p>
						{/if}
						{#if hasEvidence}
							<div class="answer-evidence" data-slot="report-answer-evidence">
								{#if evidence?.sample}<p>{evidence.sample}</p>{/if}
								{#if evidence?.coverage}<p>{evidence.coverage}</p>{/if}
								{#if evidence?.note}<p>{evidence.note}</p>{/if}
								{@render meta?.()}
							</div>
						{/if}
					</div>
				{/if}
			</div>
		{/if}

		{#if actions}
			<div class="answer-actions" data-slot="report-answer-actions">
				{@render actions()}
			</div>
		{/if}
	</div>
</div>

<style>
	.report-answer {
		container-type: inline-size;
		min-inline-size: 0;
	}
	.answer-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem 1.5rem;
		min-inline-size: 0;
	}
	.answer-statement {
		min-inline-size: 0;
	}
	.answer-context {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.375rem 1rem;
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}
	.answer-context p {
		margin: 0;
	}
	.answer-details {
		display: contents;
	}
	.answer-comparison {
		font-size: var(--text-small);
		color: var(--foreground);
	}
	.answer-evidence {
		display: grid;
		gap: 0.25rem;
		min-inline-size: 0;
		font-size: var(--text-small);
		color: var(--muted-foreground);
	}
	.answer-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		gap: 0.5rem;
		min-inline-size: 0;
	}
	@media (width < 64rem) {
		@container (min-width: 36rem) {
			.has-actions:where(.short-context) {
				grid-template-areas: 'statement statement' 'context actions';
				grid-template-columns: minmax(0, 1fr) auto;
			}
			.has-actions:where(.short-context) .answer-statement {
				grid-area: statement;
			}
			.has-actions:where(.short-context) .answer-context {
				grid-area: context;
			}
			.has-actions:where(.short-context) .answer-actions {
				grid-area: actions;
				justify-content: end;
			}
		}
	}
	@container (min-width: 50rem) {
		.has-actions {
			grid-template-areas: 'statement actions' 'context context';
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.has-actions .answer-statement {
			grid-area: statement;
		}
		.has-actions .answer-context {
			grid-area: context;
		}
		.has-actions .answer-actions {
			grid-area: actions;
			justify-content: end;
		}
		.has-actions.has-statement .answer-actions {
			align-self: end;
		}
		.has-actions.bare {
			grid-template-areas: 'statement actions';
		}
	}
	@container (min-width: 50rem) and (max-width: 63.99rem) {
		.answer-grid.aside.has-actions {
			grid-template-areas: 'statement statement' 'stamp actions' 'details details';
			grid-template-columns: minmax(0, 1fr) auto;
			align-items: center;
		}
		.answer-grid.aside.has-actions:is(.one-row, .bare) {
			grid-template-areas: 'statement statement' 'stamp actions';
		}
		.answer-grid.aside.has-actions .answer-statement {
			grid-area: statement;
		}
		.answer-grid.aside.has-actions .answer-context {
			display: contents;
		}
		.answer-grid.aside.has-actions .answer-stamp {
			grid-area: stamp;
			justify-self: start;
			white-space: nowrap;
		}
		.answer-grid.aside.has-actions .answer-actions {
			grid-area: actions;
			align-self: center;
		}
		.answer-grid.aside.has-actions .answer-details {
			grid-area: details;
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 0.375rem 1rem;
			min-inline-size: 0;
		}
	}
	@container (min-width: 64rem) {
		.aside {
			grid-template-areas: 'statement stamp actions' 'details details details';
			grid-template-columns: minmax(0, 1fr) auto auto;
		}
		.aside.one-row {
			grid-template-areas: 'statement stamp actions';
		}
		.aside.one-row:not(.has-actions) {
			grid-template-areas: 'statement stamp';
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.aside .answer-statement {
			grid-area: statement;
		}
		.aside .answer-context {
			display: contents;
		}
		.aside .answer-stamp {
			grid-area: stamp;
			align-self: center;
			white-space: nowrap;
		}
		.aside .answer-actions {
			grid-area: actions;
			align-self: center;
		}
		.aside .answer-details {
			grid-area: details;
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 0.375rem 1rem;
			min-inline-size: 0;
		}
	}
	@container (min-width: 50rem) {
		.answer-grid.full-statement.has-actions {
			grid-template-areas: 'statement statement' 'stamp actions' 'details details';
			grid-template-columns: minmax(0, 1fr) auto;
			align-items: center;
		}
		.answer-grid.full-statement.has-actions:is(.one-row, .bare) {
			grid-template-areas: 'statement statement' 'stamp actions';
		}
		.answer-grid.full-statement .answer-statement {
			grid-area: statement;
		}
		.answer-grid.full-statement .answer-context {
			display: contents;
		}
		.answer-grid.full-statement .answer-stamp {
			grid-area: stamp;
			justify-self: start;
			white-space: nowrap;
		}
		.answer-grid.full-statement .answer-actions {
			grid-area: actions;
			align-self: center;
		}
		.answer-grid.full-statement .answer-details {
			grid-area: details;
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 0.375rem 1rem;
			min-inline-size: 0;
		}
	}
</style>
