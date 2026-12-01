<!--
  Free-text listing search. `label` is the accessible name; the placeholder is only a hint. Focus
  shows the standard 2px focus ring from `@yesid/ui/base.css`, with no glow.
-->
<script lang="ts" module>
	import type { HTMLInputAttributes } from 'svelte/elements';
	export interface SearchInputProps extends Omit<HTMLInputAttributes, 'value' | 'children' | 'class'> {
		ref?: HTMLInputElement | null;
		visibleLabel?: boolean;
		description?: string;
		/** Opt into body text without changing existing compact callers. */
		textSize?: 'small' | 'body';
		value?: string;
		label: string;
		placeholder: string;
		/** Show a 44px clear button while the field has text (requires `clearLabel`). */
		clearable?: boolean;
		clearLabel?: string;
		onClear?: () => void;
		invalid?: boolean;
		/** Defaults to `testId`, else `listing-search`. */
		name?: string;
		testId?: string;
		class?: string;
	}
</script>

<script lang="ts">
	import SearchIcon from '@lucide/svelte/icons/search';
	import Input, { type InputProps } from '../primitives/input/input.svelte';

	const uid = $props.id();
	let {
		value = $bindable(''),
		ref = $bindable(null),
		visibleLabel = false,
		description,
		textSize = 'small',
		id = uid,
		class: className,
		'aria-describedby': describedBy,
		label,
		placeholder,
		clearable = false,
		clearLabel,
		onClear,
		invalid = false,
		testId,
		name = testId ?? 'listing-search',
		disabled = false,
		type = 'text',
		...restProps
	}: SearchInputProps = $props();

	const computedDescribedBy = $derived(
		[describedBy, description ? `${id}-description` : undefined].filter(Boolean).join(' ') || undefined,
	);
	const forwardedProps = $derived<Omit<InputProps, 'ref' | 'value'>>({
		...restProps,
		id,
		disabled,
		type,
		name,
		placeholder,
		textSize,
		clearable,
		clearLabel,
		onClear,
		invalid,
		'aria-describedby': computedDescribedBy,
		'aria-label': visibleLabel ? undefined : label,
		leadingIcon: searchIcon,
		class: className,
		...(testId !== undefined ? { 'data-testid': testId } : {}),
	});
</script>

{#snippet searchIcon()}
	<SearchIcon size={16} strokeWidth={1.75} aria-hidden="true" />
{/snippet}

{#snippet searchField()}
	<Input {...forwardedProps} bind:ref bind:value />
{/snippet}

{#if visibleLabel || description}
	<div>
		{#if visibleLabel}<label for={id} class="block mb-2">{label}</label>{/if}
		{@render searchField()}
		{#if description}<p id={`${id}-description`} class="mt-2 text-body">{description}</p>{/if}
	</div>
{:else}
	{@render searchField()}
{/if}
