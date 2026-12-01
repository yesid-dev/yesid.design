<script lang="ts" module>
	import { Tabs as TabsPrimitive } from 'bits-ui';
	import { tv } from 'tailwind-variants';
	import { twMergeConfig } from '../../cn/index.js';

	// `default` = bordered pill rail on a card surface matching SegmentedChoice.
	// `line`    = transparent rail with a crisp bottom border; active trigger draws a primary rule.
	// `station` = horizontal-scrolling station-tabs rail using shared station-tabs.css semantics.
	const tabsListVariants = tv(
		{
			base: 'group/tabs-list inline-flex w-fit max-w-full items-center justify-center rounded-lg text-muted-foreground group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col',
			variants: {
				variant: {
					default: 'gap-1 border border-border bg-card p-1',
					line: 'gap-1 rounded-none border-b border-border bg-transparent p-0',
					station: 'station-tabs w-full min-w-0 flex-nowrap justify-start overflow-x-auto overscroll-x-contain rounded-none p-0 touch-pan-x',
				},
			},
			defaultVariants: {
				variant: 'default',
			},
		},
		{ twMergeConfig },
	);

	export type TabsListVariant = 'default' | 'line' | 'station';
	export type TabsListProps = TabsPrimitive.ListProps & {
		variant?: TabsListVariant;
	};
</script>

<script lang="ts">
	import { cn } from '../../cn/index.js';

	let {
		ref = $bindable(null),
		variant = 'default',
		class: className,
		...restProps
	}: TabsListProps = $props();
</script>

<TabsPrimitive.List
	bind:ref
	data-slot="tabs-list"
	data-variant={variant}
	class={cn(tabsListVariants({ variant }), className)}
	{...restProps}
/>
