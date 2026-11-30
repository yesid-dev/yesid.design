<!--
  Free-text listing search. `label` is the accessible name; the placeholder is only a hint. Focus
  shows the standard 2px focus ring from `@yesid/ui/base.css`, with no glow.
-->
<script lang="ts" module>
	import type { HTMLInputAttributes } from 'svelte/elements';
	export interface SearchInputProps extends Omit<HTMLInputAttributes, 'value'> {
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
	}
</script>

<script lang="ts">
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';
	import { cn } from '../cn/index.js';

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
		'aria-invalid': ariaInvalid,
		label,
		placeholder,
		clearable = false,
		clearLabel,
		onClear,
		invalid = false,
		testId,
		name = testId ?? 'listing-search',
		disabled = false,
		...restProps
	}: SearchInputProps = $props();

	const showClear = $derived(clearable && !disabled && !restProps.readonly && value.length > 0 && Boolean(clearLabel));
	const isInvalid = $derived(invalid || ariaInvalid === true || ariaInvalid === 'true');

	function handleClear() {
		value = '';
		onClear?.();
		ref?.focus();
	}
</script>

{#snippet searchField()}
<div class="relative w-full" data-slot="listing-search-field">
	<input
		{...restProps}
		bind:this={ref}
		{id}
		{disabled}
		type={restProps.type ?? 'text'}
		aria-describedby={[describedBy, description ? `${id}-description` : undefined].filter(Boolean).join(' ') || undefined}
		aria-invalid={isInvalid ? true : undefined}
		{name}
		aria-label={visibleLabel ? undefined : label}
		{placeholder}
		bind:value
		class={cn(
			'w-full min-h-[var(--size-tap-min)] rounded-lg border border-[var(--input)] bg-[var(--card)] px-4 py-2.5 pl-10 text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] transition-colors disabled:cursor-not-allowed disabled:opacity-50',
			textSize === 'body' ? 'font-sans text-body' : 'font-mono text-sm',
			showClear && 'pr-11',
			isInvalid && 'border-[var(--destructive)]',
			className,
		)}
		data-testid={testId}
	/>
	<SearchIcon
		class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]"
		size={16}
		strokeWidth={1.75}
		aria-hidden="true"
	/>
	{#if showClear}
		<button
			type="button"
			class="absolute right-0 top-1/2 inline-flex size-[var(--size-tap-min)] -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ring)]"
			aria-label={clearLabel}
			data-slot="search-input-clear"
			onclick={handleClear}
		>
			<XIcon size={16} strokeWidth={2} aria-hidden="true" />
		</button>
	{/if}
</div>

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
