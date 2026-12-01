<!--
  Viewport-clamped interactive popover built on bits-ui Popover. Use Tooltip for plain text hints;
  use Popover when the floating panel holds rich detail, structured figures, or interactive controls.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { Popover as PopoverPrimitive } from 'bits-ui';

	export interface PopoverProps extends Omit<PopoverPrimitive.ContentProps, 'children'> {
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		ref?: HTMLElement | null;
		trigger: NonNullable<PopoverPrimitive.TriggerProps['child']>;
		children: Snippet;
		side?: 'top' | 'right' | 'bottom' | 'left';
		align?: 'start' | 'center' | 'end';
		sideOffset?: number;
		collisionPadding?: number;
		avoidCollisions?: boolean;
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
		ref = $bindable<HTMLElement | null>(null),
		trigger,
		children,
		side = 'bottom',
		align = 'center',
		sideOffset = 10,
		collisionPadding = 12,
		avoidCollisions = true,
		label,
		class: className,
		...restProps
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
			{...restProps}
			bind:ref
			{side}
			{align}
			{sideOffset}
			{collisionPadding}
			{avoidCollisions}
			sticky="partial"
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
