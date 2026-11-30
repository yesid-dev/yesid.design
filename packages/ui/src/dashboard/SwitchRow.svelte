<!--
  44px labeled switch row built directly on the `Switch` primitive, with optional
  leading decoration and supporting description line.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { SwitchProps } from '../primitives/switch/index.js';

	export interface SwitchRowProps extends SwitchProps {
		/** Optional muted description displayed beneath the switch row. */
		description?: string;
		/** Optional leading decorative icon or indicator rendered beside the switch. */
		leading?: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import { Switch } from '../primitives/switch/index.js';

	let {
		label,
		stateLabels,
		checked = $bindable(false),
		onCheckedChange,
		disabled = false,
		description,
		leading,
		class: className,
	}: SwitchRowProps = $props();
</script>

<div
	class={cn('switch-row', className)}
	data-slot="switch-row"
	data-checked={checked ? 'true' : 'false'}
	data-disabled={disabled ? 'true' : undefined}
>
	<div class="switch-row-control">
		{#if leading}
			<span class="switch-row-leading" aria-hidden="true">{@render leading()}</span>
		{/if}
		<Switch
			{label}
			{stateLabels}
			bind:checked
			{onCheckedChange}
			{disabled}
			class="switch-row-button"
		/>
	</div>
	{#if description}
		<p class="switch-row-description" data-slot="switch-row-description">{description}</p>
	{/if}
</div>

<style>
	.switch-row {
		display: grid;
		gap: 0.25rem;
		inline-size: 100%;
		min-inline-size: 0;
	}
	.switch-row-control {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-inline-size: 0;
	}
	.switch-row-leading {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
		color: var(--muted-foreground);
	}
	.switch-row :global(.switch-row-button) {
		flex: 1 1 auto;
		inline-size: 100%;
		min-block-size: var(--size-tap-min);
	}
	.switch-row-description {
		margin: 0;
		color: var(--muted-foreground);
		font-size: var(--text-caption);
		line-height: 1.45;
		overflow-wrap: anywhere;
	}
</style>
