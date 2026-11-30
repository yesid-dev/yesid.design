<!--
  Standard multi-line text input matching Input and Combobox surface, border, and focus tokens.
-->
<script lang="ts" module>
	import type { HTMLTextareaAttributes } from 'svelte/elements';

	export interface TextareaProps extends Omit<HTMLTextareaAttributes, 'value'> {
		ref?: HTMLTextAreaElement | null;
		value?: string;
		textSize?: 'small' | 'body';
		invalid?: boolean;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../cn/index.js';

	let {
		ref = $bindable(null),
		value = $bindable(''),
		textSize = 'body',
		invalid = false,
		class: className,
		'aria-invalid': ariaInvalid,
		...restProps
	}: TextareaProps = $props();

	const isInvalid = $derived(invalid || ariaInvalid === true || ariaInvalid === 'true');
</script>

<textarea
	{...restProps}
	bind:this={ref}
	bind:value
	data-slot="textarea"
	aria-invalid={isInvalid ? true : undefined}
	class={cn(
		'w-full min-w-0 min-h-28 rounded-lg border border-[var(--input)] bg-[var(--card)] px-3.5 py-2.5 text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] transition-colors disabled:cursor-not-allowed disabled:opacity-50',
		textSize === 'body' ? 'font-sans text-body' : 'font-mono text-small',
		isInvalid && 'border-[var(--destructive)]',
		className,
	)}
></textarea>
