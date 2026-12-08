<!--
  A segmented single choice with radio-group semantics: one tab stop, arrow keys move and select,
  disabled options are skipped. It is controlled: every pick, including the current option, calls
  `onSelect` and the caller sets `value`. `joined-grid` lays the options out two per row as one
  block and drops to one column when narrow or enlarged text would split words.
-->
<script module lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';

	export interface SegmentedChoiceOption<K extends string = string> {
		readonly key: K;
		readonly label: string;
		/** Shown instead of `label`, which then becomes the accessible name and tooltip. */
		readonly compactLabel?: string;
		readonly disabled?: boolean;
		readonly describedById?: string;
		readonly title?: string;
	}

	export interface SegmentedChoiceProps<K extends string = string>
		extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'role' | 'aria-label'> {
		readonly options: readonly SegmentedChoiceOption<K>[];
		readonly value: K;
		readonly label: string;
		readonly onSelect: (key: K) => void;
		readonly variant?: 'default' | 'joined-grid' | 'fit-row';
		readonly class?: string;
	}
</script>

<script lang="ts" generics="K extends string = string">
	import { boop, pressBounce } from '@yesid/motion/actions';
	import { cn } from '../cn/index.js';

	let {
		options,
		value,
		label,
		onSelect,
		variant = 'default',
		class: className,
		...restProps
	}: SegmentedChoiceProps<K> = $props();

	const refs: (HTMLButtonElement | null)[] = $state([]);
	// The longest unbreakable run in characters: words split at spaces and after hyphens, where a line
	// may break, each part keeping its hyphen. The joined grid keeps each column at least that wide (in
	// `ch` of the segment font) and drops to one column below it, so a word does not break mid-word.
	const longestWord = $derived(
		Math.max(
			0,
			...options.flatMap((option) =>
				(option.compactLabel ?? option.label)
					.split(/\s+/)
					.flatMap((word) => word.match(/[^-]*-|[^-]+$/g) ?? [])
					.map((part) => [...part].length),
			),
		),
	);
	const selectedIndex = $derived(options.findIndex((option) => option.key === value));
	const checkedIndex = $derived(
		selectedIndex >= 0
			? selectedIndex
			: Math.max(
					0,
					options.findIndex((option) => !option.disabled),
				),
	);

	function pointerTitle(option: SegmentedChoiceOption<K>): string | undefined {
		return option.title ?? (option.compactLabel ? option.label : undefined);
	}

	function pick(option: SegmentedChoiceOption<K>): void {
		if (!option.disabled) onSelect(option.key);
	}

	function onkeydown(event: KeyboardEvent): void {
		const direction =
			event.key === 'ArrowRight' || event.key === 'ArrowDown'
				? 1
				: event.key === 'ArrowLeft' || event.key === 'ArrowUp'
					? -1
					: 0;
		if (direction === 0 || options.length === 0) return;

		for (let step = 1; step <= options.length; step += 1) {
			const next =
				(((checkedIndex + direction * step) % options.length) + options.length) % options.length;
			const option = options[next]!;
			if (!option.disabled) {
				event.preventDefault();
				onSelect(option.key);
				refs[next]?.focus();
				return;
			}
		}
	}
</script>

<div
	class={cn(
		'segmented-choice',
		variant === 'joined-grid' && 'segmented-choice--joined-grid',
		variant === 'fit-row' && 'segmented-choice--fit-row',
		className,
	)}
	data-slot="segmented-choice"
	data-variant={variant}
	{...restProps}
	role="radiogroup"
	aria-label={label}
	data-segment-count={options.length}
	style:--segmented-choice-word={variant === 'joined-grid' ? `${longestWord}ch` : undefined}
>
	{#each options as option, index (option.key)}
		<button
			bind:this={refs[index]}
			type="button"
			role="radio"
			class={cn(
				'tap-press segmented-choice-segment',
				value === option.key && 'segmented-choice-segment--active',
			)}
			aria-checked={value === option.key}
			aria-describedby={option.describedById}
			aria-label={option.compactLabel ? option.label : undefined}
			title={pointerTitle(option)}
			disabled={option.disabled}
			tabindex={index === checkedIndex ? 0 : -1}
			onclick={() => pick(option)}
			use:boop={{ scale: 1.04 }}
			use:pressBounce
			{onkeydown}
		>
			{option.compactLabel ?? option.label}
		</button>
	{/each}
</div>

<style>
	.segmented-choice {
		display: inline-flex;
		flex-wrap: wrap;
		min-inline-size: 0;
		max-inline-size: 100%;
		gap: 0.25rem;
		padding: 0.25rem;
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		background-color: var(--card);
	}
	.segmented-choice--fit-row { width: 100%; }
	.segmented-choice--fit-row .segmented-choice-segment { flex: 1 1 auto; }
	/* Each column is at least its longest word: `ch` in the segment font, which sets the root font too,
	   plus the 0.375rem padding on each side. Two words that cannot fit side by side drop to one column. */
	.segmented-choice--joined-grid {
		display: grid;
		font-family: var(--segmented-choice-font, var(--font-mono));
		font-size: var(--text-small);
		grid-template-columns: repeat(
			auto-fit,
			minmax(
				min(
					100%,
					max(
						var(--segmented-choice-min-column, 7em),
						calc(50% - 1px),
						calc(var(--segmented-choice-word, 0ch) + 0.75rem)
					)
				),
				1fr
			)
		);
		grid-auto-rows: minmax(52px, auto);
		width: 100%;
		min-width: 0;
		gap: 1px;
		padding: 0;
		overflow: hidden;
		background: var(--border);
	}
	.segmented-choice--joined-grid .segmented-choice-segment {
		width: 100%;
		min-width: 0;
		min-height: 52px;
		padding-inline: 0.375rem;
		border: 0;
		border-radius: 0;
		background-color: color-mix(in srgb, var(--primary) 6%, var(--card));
		scale: 1 !important;
		transform: none !important;
	}
	.segmented-choice--joined-grid .segmented-choice-segment:disabled:not(.segmented-choice-segment--active) {
		opacity: 1;
		color: color-mix(in srgb, var(--muted-foreground) 40%, transparent);
	}
	.segmented-choice--joined-grid .segmented-choice-segment:last-child:nth-child(odd) {
		grid-column: 1 / -1;
	}
	.segmented-choice--joined-grid .segmented-choice-segment--active {
		background-color: var(--primary);
		box-shadow: inset 0 1px 0 var(--edge-highlight);
	}
	.segmented-choice--joined-grid .segmented-choice-segment:focus-visible {
		outline-offset: -3px;
	}
	.segmented-choice-segment {
		appearance: none;
		border: 0;
		background: transparent;
		color: var(--muted-foreground);
		/* A product may set `--segmented-choice-font` once in its theme, e.g. to the body font. */
		font-family: var(--segmented-choice-font, var(--font-mono));
		font-size: var(--text-small);
		line-height: 1.2;
		display: inline-grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: center;
		text-align: center;
		min-inline-size: 0;
		max-inline-size: 100%;
		min-height: 44px;
		white-space: normal;
		overflow-wrap: break-word;
		padding: 0.375rem 0.8rem;
		border-radius: var(--radius-md);
		cursor: pointer;
		transition:
			background-color var(--duration-fast) var(--ease-default),
			color var(--duration-fast) var(--ease-default);
	}
	.segmented-choice-segment:hover:not(:disabled):not(.segmented-choice-segment--active) {
		color: var(--foreground);
	}
	.segmented-choice-segment:disabled {
		cursor: not-allowed;
	}
	.segmented-choice-segment:disabled:not(.segmented-choice-segment--active) {
		opacity: 0.4;
	}
	.segmented-choice-segment--active {
		background-color: var(--primary);
		color: var(--primary-foreground);
	}
	.segmented-choice-segment:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
	@media (forced-colors: active) {
		.segmented-choice--joined-grid {
			gap: 0;
			background: Canvas;
		}
		.segmented-choice--joined-grid .segmented-choice-segment {
			background-color: ButtonFace;
			border: 1px solid ButtonBorder;
		}
		.segmented-choice-segment--active,
		.segmented-choice--joined-grid .segmented-choice-segment--active {
			forced-color-adjust: none;
			background-color: Highlight;
			color: HighlightText;
			box-shadow: none;
		}
		.segmented-choice--joined-grid .segmented-choice-segment--active {
			border-color: Highlight;
		}
		.segmented-choice-segment--active:focus-visible {
			outline-color: CanvasText;
		}
		.segmented-choice--joined-grid .segmented-choice-segment--active:focus-visible {
			/* Beats base.css's !important CanvasText outline, which sits inside the Highlight fill here. */
			outline-color: HighlightText !important;
			outline-offset: -4px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.segmented-choice-segment {
			transition: none;
		}
	}
</style>
