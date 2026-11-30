<!--
  Accessible form field wrapper supplying a visible label, optional helper description, and inline
  error message wired via aria-describedby.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface FieldControlContext {
		id: string;
		describedBy: string | undefined;
		invalid: boolean;
	}

	export interface FieldProps {
		label: string;
		id?: string;
		description?: string;
		error?: string;
		required?: boolean;
		class?: string;
		children: Snippet<[FieldControlContext]>;
	}
</script>

<script lang="ts">
	import { cn } from '../../cn/index.js';

	const uid = $props.id();

	let {
		label,
		id = uid,
		description,
		error,
		required = false,
		class: className,
		children,
	}: FieldProps = $props();

	const descriptionId = $derived(description ? `${id}-description` : undefined);
	const errorId = $derived(error ? `${id}-error` : undefined);
	const describedBy = $derived([descriptionId, errorId].filter(Boolean).join(' ') || undefined);
	const invalid = $derived(Boolean(error));
</script>

<div class={cn('grid min-w-0 gap-1.5', className)} data-slot="field" data-invalid={invalid || undefined}>
	<label for={id} class="text-small font-medium text-[var(--foreground)]">
		{label}{#if required}<span class="ml-0.5 text-[var(--primary)]" aria-hidden="true">*</span>{/if}
	</label>
	{@render children({ id, describedBy, invalid })}
	{#if description}
		<p id={descriptionId} class="text-caption text-[var(--muted-foreground)]">{description}</p>
	{/if}
	{#if error}
		<p id={errorId} role="alert" class="text-caption text-[var(--destructive)]">{error}</p>
	{/if}
</div>
