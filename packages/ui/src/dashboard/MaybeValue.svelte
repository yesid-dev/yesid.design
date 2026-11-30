<!--
  Renders a formatted value when present or delegates cleanly to `AbsentValue`
  (or a custom `absent` snippet) when `null`, `undefined`, empty, or non-finite.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { AbsentValueTone, AbsentValueVariant } from './AbsentValue.svelte';

	export interface MaybeValueProps {
		/** Present value to display. `null`, `undefined`, `""`, and non-finite numbers render as absent. */
		value?: string | number | null;
		/** Explicit presence override when rendering custom `children`. */
		present?: boolean;
		/** Custom content rendered when present. */
		children?: Snippet;
		/** Visible placeholder or absence label forwarded to `AbsentValue`. */
		absentLabel: string;
		/** Optional explanation forwarded to `AbsentValue`. */
		absentExplanation?: string;
		/** Optional custom absence snippet replacing `AbsentValue`. */
		absent?: Snippet;
		/** Presentation density forwarded to `AbsentValue`. Defaults to `'inline'`. */
		variant?: AbsentValueVariant;
		/** Tone forwarded to `AbsentValue`. Defaults to `'neutral'`. */
		tone?: AbsentValueTone;
		/** Disclosure toggle forwarded to `AbsentValue`. Defaults to `true`. */
		disclosure?: boolean;
		/** Decorative glyph forwarded to `AbsentValue`. */
		glyph?: string;
		class?: string;
	}
</script>

<script lang="ts">
	import AbsentValue from './AbsentValue.svelte';

	let {
		value,
		present,
		children,
		absentLabel,
		absentExplanation,
		absent,
		variant = 'inline',
		tone = 'neutral',
		disclosure = true,
		glyph,
		class: className,
	}: MaybeValueProps = $props();

	const hasValue = $derived(
		value != null && value !== '' && (typeof value !== 'number' || Number.isFinite(value)),
	);
	const show = $derived(present ?? hasValue);
</script>

{#if show}
	{#if children}
		{@render children()}
	{:else}
		{value}
	{/if}
{:else if absent}
	{@render absent()}
{:else}
	<AbsentValue
		label={absentLabel}
		explanation={absentExplanation}
		{variant}
		{tone}
		{disclosure}
		{glyph}
		class={className}
	/>
{/if}
