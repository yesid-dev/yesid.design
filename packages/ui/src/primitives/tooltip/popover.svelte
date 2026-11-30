<!--
  Viewport-clamped interactive popover built on bits-ui Popover. Use Tooltip for plain text hints;
  use Popover when the floating panel holds rich detail, structured figures, or interactive controls.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { Popover as PopoverPrimitive } from 'bits-ui';

	export interface PopoverProps {
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		trigger: NonNullable<PopoverPrimitive.TriggerProps['child']>;
		children: Snippet;
		side?: 'top' | 'right' | 'bottom' | 'left';
		align?: 'start' | 'center' | 'end';
		sideOffset?: number;
		label?: string;
		class?: string;
	}
</script>

<script lang="ts">
	import { Popover as BitsPopover } from 'bits-ui';
	import { cn } from '../../cn/index.js';

	let {
		open = $bindable(false),
		onOpenChange,
		trigger,
		children,
		side = 'bottom',
		align = 'center',
		sideOffset = 6,
		label,
		class: className,
	}: PopoverProps = $props();
</script>

<BitsPopover.Root bind:open {onOpenChange}>
	<BitsPopover.Trigger>
		{#snippet child({ props })}
			{@render trigger({ props })}
		{/snippet}
	</BitsPopover.Trigger>
	<BitsPopover.Portal>
		<BitsPopover.Content
			{side}
			{align}
			{sideOffset}
			collisionPadding={8}
			aria-label={label}
			data-slot="popover-content"
			class={cn(
				'z-(--z-overlay) max-w-[min(var(--container-sm),calc(100dvw-2rem))] rounded-lg border border-border bg-popover p-3 text-small text-popover-foreground shadow-card outline-none',
				className,
			)}
		>
			{@render children()}
		</BitsPopover.Content>
	</BitsPopover.Portal>
</BitsPopover.Root>
