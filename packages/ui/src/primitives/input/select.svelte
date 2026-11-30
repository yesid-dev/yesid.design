<!--
  Standard native select control matching Input and Combobox chrome, with a unified stroked
  Lucide ChevronDown indicator and 44px minimum tap height.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLSelectAttributes } from 'svelte/elements';

	export interface SelectOption {
		readonly value: string;
		readonly label: string;
		readonly disabled?: boolean;
	}

	export interface SelectProps extends Omit<HTMLSelectAttributes, 'value' | 'children'> {
		ref?: HTMLSelectElement | null;
		value?: string;
		options?: readonly SelectOption[];
		placeholder?: string;
		textSize?: 'small' | 'body';
		invalid?: boolean;
		class?: string;
		wrapperClass?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { cn } from '../../cn/index.js';

	let {
		ref = $bindable(null),
		value = $bindable(''),
		options,
		placeholder,
		textSize = 'small',
		invalid = false,
		class: className,
		wrapperClass,
		children,
		'aria-invalid': ariaInvalid,
		...restProps
	}: SelectProps = $props();

	const isInvalid = $derived(invalid || ariaInvalid === true || ariaInvalid === 'true');
</script>

<div class={cn('relative inline-grid w-full min-w-0', wrapperClass)} data-slot="select-wrapper">
	<select
		{...restProps}
		bind:this={ref}
		bind:value
		data-slot="select"
		aria-invalid={isInvalid ? true : undefined}
		class={cn(
			'yesid-select w-full min-w-0 min-h-[var(--size-tap-min)] cursor-pointer appearance-none rounded-lg border border-[var(--input)] bg-[var(--card)] py-2.5 pl-3.5 pr-10 text-[var(--foreground)] transition-colors disabled:cursor-not-allowed disabled:opacity-50',
			textSize === 'body' ? 'font-sans text-body' : 'font-mono text-small',
			isInvalid && 'border-[var(--destructive)]',
			className,
		)}
	>
		{#if placeholder}
			<option value="" disabled={Boolean(restProps.required)}>{placeholder}</option>
		{/if}
		{#if options}
			{#each options as option (option.value)}
				<option value={option.value} disabled={option.disabled}>{option.label}</option>
			{/each}
		{:else if children}
			{@render children()}
		{/if}
	</select>
	<ChevronDown
		size={16}
		strokeWidth={2}
		class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]"
		aria-hidden="true"
	/>
</div>

<style>
	.yesid-select,
	.yesid-select option {
		background-color: var(--card);
		color: var(--foreground);
	}
</style>
