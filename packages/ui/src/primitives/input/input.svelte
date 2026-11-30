<!--
  Standard single-line text, search, email, date, or numeric input matching Combobox chrome:
  44px minimum tap height, card surface, --input border, 2px --ring focus outline, optional
  leading icon and clear button. All accessible labels stay in the caller.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	export interface InputProps extends Omit<HTMLInputAttributes, 'value' | 'children'> {
		ref?: HTMLInputElement | null;
		value?: string;
		textSize?: 'small' | 'body';
		invalid?: boolean;
		clearable?: boolean;
		clearLabel?: string;
		onClear?: () => void;
		leadingIcon?: Snippet;
		class?: string;
		wrapperClass?: string;
	}
</script>

<script lang="ts">
	import XIcon from '@lucide/svelte/icons/x';
	import { cn } from '../../cn/index.js';

	let {
		ref = $bindable(null),
		value = $bindable(''),
		textSize = 'small',
		invalid = false,
		clearable = false,
		clearLabel,
		onClear,
		leadingIcon,
		class: className,
		wrapperClass,
		type = 'text',
		disabled = false,
		'aria-invalid': ariaInvalid,
		...restProps
	}: InputProps = $props();

	const showClear = $derived(clearable && !disabled && !restProps.readonly && value.length > 0 && Boolean(clearLabel));
	const isInvalid = $derived(invalid || ariaInvalid === true || ariaInvalid === 'true');

	function handleClear() {
		value = '';
		onClear?.();
		ref?.focus();
	}
</script>

{#if leadingIcon || clearable}
	<div class={cn('relative flex w-full min-w-0 items-center', wrapperClass)} data-slot="input-wrapper">
		{#if leadingIcon}
			<span
				class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]"
				aria-hidden="true"
			>
				{@render leadingIcon()}
			</span>
		{/if}
		<input
			{...restProps}
			bind:this={ref}
			bind:value
			{type}
			{disabled}
			data-slot="input"
			aria-invalid={isInvalid ? true : undefined}
			class={cn(
				'yesid-input w-full min-w-0 min-h-[var(--size-tap-min)] rounded-lg border border-[var(--input)] bg-[var(--card)] px-3.5 py-2.5 text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] transition-colors disabled:cursor-not-allowed disabled:opacity-50',
				textSize === 'body' ? 'font-sans text-body' : 'font-mono text-small',
				leadingIcon && 'pl-10',
				showClear && 'pr-11',
				isInvalid && 'border-[var(--destructive)]',
				className,
			)}
		/>
		{#if showClear}
			<button
				type="button"
				class="absolute right-0 top-1/2 inline-flex size-[var(--size-tap-min)] -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ring)]"
				aria-label={clearLabel}
				data-slot="input-clear"
				onclick={handleClear}
			>
				<XIcon size={16} strokeWidth={2} aria-hidden="true" />
			</button>
		{/if}
	</div>
{:else}
	<input
		{...restProps}
		bind:this={ref}
		bind:value
		{type}
		{disabled}
		data-slot="input"
		aria-invalid={isInvalid ? true : undefined}
		class={cn(
			'yesid-input w-full min-w-0 min-h-[var(--size-tap-min)] rounded-lg border border-[var(--input)] bg-[var(--card)] px-3.5 py-2.5 text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] transition-colors disabled:cursor-not-allowed disabled:opacity-50',
			textSize === 'body' ? 'font-sans text-body' : 'font-mono text-small',
			isInvalid && 'border-[var(--destructive)]',
			className,
		)}
	/>
{/if}

<style>
	:global([data-theme='dark']) .yesid-input {
		color-scheme: dark;
	}
</style>
