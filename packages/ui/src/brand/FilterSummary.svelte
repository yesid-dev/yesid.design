<!-- Result count for the active filters and a control that clears them. -->
<script lang="ts" module>
	export interface FilterSummaryProps {
		count: number;
		/** Localized templates with a `{count}` placeholder, e.g. `{count} result` / `{count} results`. */
		countLabel: { singular: string; plural: string };
		/** BCP 47 locale for the plural rule; French counts 0 as singular. */
		locale: string;
		clearLabel: string;
		onClear: () => void;
		/** Whether any filter can be cleared. Defaults to true for existing callers. */
		canClear?: boolean;
	}

	const pluralRulesCache = new Map<string, Intl.PluralRules>();
	const numberFormatCache = new Map<string, Intl.NumberFormat>();

	function getPluralRules(locale: string): Intl.PluralRules {
		let rules = pluralRulesCache.get(locale);
		if (!rules) {
			rules = new Intl.PluralRules(locale);
			pluralRulesCache.set(locale, rules);
		}
		return rules;
	}

	function getNumberFormat(locale: string): Intl.NumberFormat {
		let format = numberFormatCache.get(locale);
		if (!format) {
			format = new Intl.NumberFormat(locale);
			numberFormatCache.set(locale, format);
		}
		return format;
	}

	/**
	 * The count in words, as FilterSummary shows it: `countLabel`'s singular or plural template for
	 * `locale`'s plural rule, with `{count}` formatted by `Intl.NumberFormat(locale)`. Pass it to
	 * ListingFrame's `resultCountText` so screen readers hear the same words when the count changes.
	 */
	export function filterCountText(
		count: number,
		countLabel: { singular: string; plural: string },
		locale: string,
	): string {
		const singular = getPluralRules(locale).select(count) === 'one';
		return (singular ? countLabel.singular : countLabel.plural).replace(
			'{count}',
			getNumberFormat(locale).format(count),
		);
	}
</script>

<script lang="ts">
	let { count, countLabel, locale, clearLabel, onClear, canClear = true }: FilterSummaryProps = $props();

	const summaryText = $derived(filterCountText(count, countLabel, locale));
</script>

<div class="mb-3 flex flex-wrap items-center gap-x-2" data-slot="filter-summary">
	<span class="text-xs text-[var(--muted-foreground)]" data-slot="filter-summary-count">
		{summaryText}
	</span>
	{#if canClear}
		<button
			type="button"
			class="tap-feedback inline-flex min-w-0 max-w-full items-center min-h-11 px-2 font-mono text-caption text-primary underline transition-colors hover:text-[var(--foreground)] active:text-[var(--foreground)]"
			data-slot="clear-filters"
			onclick={onClear}
		>
			{clearLabel}
		</button>
	{/if}
</div>
