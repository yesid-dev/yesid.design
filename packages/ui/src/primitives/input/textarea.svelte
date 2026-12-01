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
	import { FIELD_BASE_CLASSES, FIELD_INVALID_CLASS, fieldTextClass, isFieldInvalid } from './field.js';

	let {
		ref = $bindable(null),
		value = $bindable(''),
		textSize = 'body',
		invalid = false,
		class: className,
		'aria-invalid': ariaInvalid,
		...restProps
	}: TextareaProps = $props();

	const isInvalid = $derived(isFieldInvalid(invalid, ariaInvalid));
</script>

<textarea
	{...restProps}
	bind:this={ref}
	bind:value
	data-slot="textarea"
	aria-invalid={isInvalid ? true : undefined}
	class={cn(
		'min-h-28 px-3.5 py-2.5 placeholder:text-[var(--muted-foreground)]',
		FIELD_BASE_CLASSES,
		fieldTextClass(textSize),
		isInvalid && FIELD_INVALID_CLASS,
		className,
	)}
></textarea>
