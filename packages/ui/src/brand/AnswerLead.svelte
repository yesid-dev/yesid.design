<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface AnswerLeadEvidence {
		/** Pre-formatted sample or supporting count line supplied by the consumer. */
		sample?: string;
		/** Optional coverage summary line. */
		coverage?: string;
		/** Optional additional context or caveat note. */
		note?: string;
	}

	export interface AnswerLeadProps {
		value: string | null;
		sentence: string;
		absent?: Snippet;
		/** Optional custom statement snippet replacing the default figure and sentence block. */
		statement?: Snippet;
		stamp?: Snippet;
		meta?: Snippet;
		/** Optional supporting counts, coverage, and caveat text. */
		evidence?: AnswerLeadEvidence;
		comparison?: string;
		actions?: Snippet;
		size?: 'md' | 'lg';
		/** `fit` sets the figure beside the sentence whenever both fit, at any width. */
		layout?: 'threshold' | 'fit';
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import MetricValue from './MetricValue.svelte';

	let {
		value,
		sentence,
		absent,
		statement,
		stamp,
		meta,
		evidence,
		comparison,
		actions,
		size = 'lg',
		layout = 'threshold',
		class: className,
	}: AnswerLeadProps = $props();
	const sentenceId = $props.id();
	const figureId = `${sentenceId}-figure`;
	// The section reads its statement in order: the figure, or what stands in for it, then the sentence.
	const labelledBy = $derived(
		statement ? undefined : value !== null || absent ? `${figureId} ${sentenceId}` : sentenceId,
	);
	const hasEvidence = $derived(Boolean(evidence?.sample || evidence?.coverage || evidence?.note));
</script>

<section
	class={cn('answer-lead', className)}
	data-slot="answer-lead"
	data-layout={layout === 'fit' ? 'fit' : undefined}
	aria-labelledby={labelledBy}
>
	<div class="answer-layout">
		<div class="answer-context">
			{#if statement}
				<div class="answer-statement">{@render statement()}</div>
			{:else}
				<div class="answer-statement" class:answer-statement-lg={size === 'lg'}>
					{#if value !== null}
						<p class="answer-value" id={figureId}>
							<span class="answer-fit">
								<span class="answer-figure" data-slot="answer-fit-measure"><MetricValue {value} {size} /></span>
								<span class="answer-measure font-heading font-extrabold leading-none tabular-nums"
									data-value={value}></span>
							</span>
						</p>
					{:else if absent}
						<div class="answer-absent" id={figureId}>{@render absent()}</div>
					{/if}
					<p class="answer-sentence" id={sentenceId}>{sentence}</p>
				</div>
			{/if}
			{#if stamp}<div>{@render stamp()}</div>{/if}
			{#if comparison}<p>{comparison}</p>{/if}
			{#if hasEvidence || meta}
				<div class="answer-meta">
					{#if evidence?.sample}<p>{evidence.sample}</p>{/if}
					{#if evidence?.coverage}<p>{evidence.coverage}</p>{/if}
					{#if evidence?.note}<p>{evidence.note}</p>{/if}
					{@render meta?.()}
				</div>
			{/if}
		</div>
		{#if actions}<div class="answer-actions">{@render actions()}</div>{/if}
	</div>
</section>

<style>
	/* Capture the two container widths before calculating their ratio.
	   https://kizu.dev/fit-to-width/ */
	@property --yesid-answer-available {
		syntax: "<length>";
		initial-value: 0px;
		inherits: true;
	}
	@property --yesid-answer-natural {
		syntax: "<length>";
		initial-value: 0px;
		inherits: false;
	}
	@property --yesid-answer-normal-size {
		syntax: "<length-percentage> | <custom-ident>";
		initial-value: 0px;
		inherits: true;
	}
	/* These values opt into fitting only when property registration works. */
	@property --yesid-answer-fit-overflow {
		syntax: "*";
		initial-value: clip;
		inherits: false;
	}
	@property --yesid-answer-fit-white-space {
		syntax: "*";
		initial-value: nowrap;
		inherits: false;
	}
	@property --yesid-answer-fit-display {
		syntax: "*";
		initial-value: grid;
		inherits: false;
	}
	@property --yesid-answer-fit-min-inline {
		syntax: "*";
		initial-value: 0px;
		inherits: false;
	}
	@property --yesid-answer-fit-container {
		syntax: "*";
		initial-value: inline-size;
		inherits: false;
	}
	.answer-lead {
		container: answer-lead / inline-size;
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}
	.answer-layout, .answer-context, .answer-statement {
		display: grid;
		gap: 0.75rem;
		min-inline-size: 0;
	}
	p { margin: 0; }
	.answer-statement { --answer-value-size: var(--text-heading); }
	.answer-statement-lg { --answer-value-size: clamp(2.25rem, var(--text-display), 2.875rem); }
	.answer-value :global(.metric-value.text-title) {
		font-size: var(--answer-value-size);
	}
	.answer-fit { display: contents; }
	.answer-measure { display: none; }

	@supports (container-type: inline-size) and (overflow-x: clip) and (zoom: tan(atan2(sign(1px) * 1px, 1px))) {
		.answer-statement {
			container-type: var(--yesid-answer-fit-container, normal);
			/* Resolve container-relative type against AnswerLead, before the measuring containers. */
			--yesid-answer-normal-size: var(--answer-value-size);
			/* Without @property, keep the scale capped at its normal size. */
			--yesid-answer-available: initial;
			--answer-fit-fallback: var(--yesid-answer-available, 1000000px);
		}
		.answer-value {
			--answer-value-size: var(--yesid-answer-normal-size);
			--yesid-answer-available: 100cqi;
			min-inline-size: var(--yesid-answer-fit-min-inline, auto);
			white-space: var(--yesid-answer-fit-white-space, inherit);
			overflow-x: var(--yesid-answer-fit-overflow, visible);
		}
		.answer-fit {
			display: var(--yesid-answer-fit-display, contents);
			grid-template-columns: max-content;
			/* The measurement track can be wider than the visible figure. */
			overflow-x: var(--yesid-answer-fit-overflow, visible);
		}
		.answer-figure, .answer-measure { grid-area: 1 / 1; }
		.answer-figure { container-type: var(--yesid-answer-fit-container, normal); }
		/* The hidden copy sizes the grid track to the normal figure width. Its
		   sibling exposes that width in cqi without contributing to the track. */
		.answer-measure {
			display: var(--yesid-answer-fit-display, none);
			block-size: 0;
			font-size: var(--answer-value-size);
			visibility: hidden;
			user-select: none;
		}
		.answer-measure::before { content: attr(data-value); }
		.answer-figure > :global(.metric-value) {
			font-size: var(--answer-value-size);
			--yesid-answer-natural: 100cqi;
			--answer-fit-room: calc(var(--yesid-answer-available) + var(--answer-fit-fallback));
			/* Linux glyph rounding added about 1.6% of the column. Allow 3% plus 1px only when shrinking. */
			--answer-fit-shrinking: max(0, sign(var(--yesid-answer-natural) - var(--answer-fit-room)));
			/* Scale the whole inline box so inherited letter and word spacing fit too. */
			zoom: clamp(0.001, tan(atan2(
				var(--answer-fit-room) - var(--answer-fit-shrinking) * (0.03 * var(--answer-fit-room) + 1px),
				max(1px, var(--yesid-answer-natural))
			)), 1);
		}
	}
	.answer-sentence { font-size: var(--text-body); }
	.answer-meta {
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
	@media (min-width: 40em) {
		/* A 13rem figure, a 1rem gap and at least 12rem for the sentence. */
		@container answer-lead (min-width: 26rem) {
			.answer-statement { display: flex; align-items: baseline; gap: 1rem; }
			.answer-value, .answer-absent {
				flex: none;
				min-inline-size: 0;
				max-inline-size: min(55%, calc(100% - 13rem));
			}
			.answer-sentence { flex: 1 1 12rem; min-inline-size: 12rem; }
			.answer-lead:not([data-layout='fit']) .answer-value {
				--yesid-answer-available: min(55cqi, calc(100cqi - 13rem));
			}
		}
	}
	/* The sentence wraps below once it no longer has 12rem beside the figure. */
	.answer-lead[data-layout='fit'] .answer-statement {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.75rem 1rem;
	}
	.answer-lead[data-layout='fit'] :is(.answer-value, .answer-absent) {
		flex: 0 1 auto;
		min-inline-size: 0;
		max-inline-size: 100%;
		overflow-wrap: break-word;
	}
	.answer-lead[data-layout='fit'] .answer-sentence {
		flex: 1 1 12rem;
		min-inline-size: 0;
	}
	@media (min-width: 64em) {
		@container answer-lead (min-width: 56rem) {
			.answer-layout { grid-template-columns: minmax(0, 1fr) fit-content(35%); gap: 1.5rem; }
			.answer-actions { justify-content: end; }
		}
	}
</style>
