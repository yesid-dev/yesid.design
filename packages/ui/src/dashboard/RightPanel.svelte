<!--
  Scrollable desktop side inspector rail built on `ScrollArea` and `Button`, with
  optional collapse, back navigation, dismiss control, header identity, and sticky footer.
  All labels and empty copy are supplied by the consumer.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface RightPanelLabels {
		/** Accessible label for the close button. */
		close: string;
		/** Accessible label for collapsing the rail (used when `collapsible` is true). */
		collapse?: string;
		/** Accessible label for expanding the rail (used when `collapsible` is true). */
		expand?: string;
		/** Accessible label for the back button (used when `canGoBack` is true). */
		back?: string;
		/** Fallback heading text when neither `title` nor `identity` is supplied. */
		defaultTitle?: string;
		/** Empty state text shown when `children` is omitted. */
		empty?: string;
	}

	export interface RightPanelProps {
		/** Panel heading text. Ignored when `identity` snippet is supplied. */
		title?: string;
		/** Optional explicit id for the heading element referenced by `aria-labelledby`. */
		headingId?: string;
		/** Consumer-supplied labels for controls and fallback copy. */
		labels: RightPanelLabels;
		/** Custom header identity snippet (replaces the default `SectionLabel`). */
		identity?: Snippet;
		/** Optional sub-header navigation snippet (for example tabs or breadcrumbs). */
		navigation?: Snippet;
		/** Optional decorative icon shown in the collapsed rail bar. */
		collapsedIcon?: Snippet;
		/** Key identifying the active inspected item; animates gently on subsequent changes. */
		surfaceKey?: string;
		/** Shows the close button. Defaults to `true`. */
		dismissible?: boolean;
		/** Shows the collapse/expand rail button. Defaults to `false`. */
		collapsible?: boolean;
		/** Shows the back navigation button. Defaults to `false`. */
		canGoBack?: boolean;
		onBack?: () => void;
		onClose?: () => void;
		children?: Snippet;
		footer?: Snippet;
		/** Stretches to fill a resizable parent pane instead of using the default fixed rail width. */
		resizable?: boolean;
		/** Collapsed rail state. Supports `bind:collapsed`. */
		collapsed?: boolean;
		onToggleCollapse?: () => void;
		class?: string;
	}
</script>

<script lang="ts">
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import PanelRightCloseIcon from '@lucide/svelte/icons/panel-right-close';
	import PanelRightOpenIcon from '@lucide/svelte/icons/panel-right-open';
	import XIcon from '@lucide/svelte/icons/x';
	import { SectionLabel } from '../brand/index.js';
	import { cn } from '../cn/index.js';
	import { Button } from '../primitives/button/index.js';
	import { ScrollArea } from '../primitives/scroll-area/index.js';

	let {
		title,
		headingId,
		labels,
		identity,
		navigation,
		collapsedIcon,
		surfaceKey = 'default',
		dismissible = true,
		collapsible = false,
		canGoBack = false,
		onBack,
		onClose,
		children,
		footer,
		resizable = false,
		collapsed = $bindable(false),
		onToggleCollapse,
		class: className,
	}: RightPanelProps = $props();

	const uid = $props.id();
	const panelHeadingId = $derived(headingId ?? `${uid}-heading`);
	const panelBodyId = $derived(`${panelHeadingId}-body`);
	const resolvedTitle = $derived(title ?? labels.defaultTitle ?? '');

	let firstSurfaceKey = $state<string>();
	let hasReentered = $state(false);

	$effect(() => {
		if (firstSurfaceKey === undefined) {
			firstSurfaceKey = surfaceKey;
		} else if (surfaceKey !== firstSurfaceKey) {
			hasReentered = true;
		}
	});

	function toggleCollapsed(): void {
		if (onToggleCollapse) {
			onToggleCollapse();
			return;
		}
		collapsed = !collapsed;
	}
</script>

<aside
	class={cn('right-panel flex h-full shrink-0 flex-col border-l border-border bg-card', className)}
	aria-labelledby={panelHeadingId}
	tabindex="-1"
	data-slot="right-panel"
	data-open={collapsed ? 'false' : 'true'}
	data-resizable={resizable ? 'true' : undefined}
	data-surface-key={surfaceKey}
>
	<div
		class={cn(
			'right-panel-head flex shrink-0 items-center gap-1 border-b border-border-subtle',
			collapsed ? 'h-14 justify-center px-0' : 'min-h-16 py-2 pr-2 pl-4',
		)}
	>
		{#if collapsible}
			<Button
				variant="ghost"
				size="icon-tap"
				type="button"
				class="-ml-1 text-muted-foreground"
				aria-label={collapsed ? labels.expand : labels.collapse}
				aria-expanded={!collapsed}
				aria-controls={panelBodyId}
				onclick={toggleCollapsed}
				data-slot="right-panel-toggle"
			>
				{#if collapsed}
					<PanelRightOpenIcon size={15} strokeWidth={2.3} aria-hidden="true" />
				{:else}
					<PanelRightCloseIcon size={15} strokeWidth={2.3} aria-hidden="true" />
				{/if}
			</Button>
		{/if}

		{#if canGoBack && !collapsed}
			<Button
				variant="ghost"
				size="icon-tap"
				type="button"
				class="text-muted-foreground"
				aria-label={labels.back}
				onclick={() => onBack?.()}
				data-slot="right-panel-back"
			>
				<ArrowLeftIcon size={14} strokeWidth={2.3} aria-hidden="true" />
			</Button>
		{/if}

		<h2
			id={panelHeadingId}
			class={cn('right-panel-identity m-0 min-w-0 flex-1 pr-1', collapsed && 'sr-only')}
		>
			{#if identity}
				{@render identity()}
			{:else}
				<SectionLabel text={resolvedTitle} variant="station" />
			{/if}
		</h2>

		{#if dismissible}
			<Button
				variant="ghost"
				size="icon-tap"
				type="button"
				class={cn('-mr-1 text-muted-foreground', collapsed && 'sr-only')}
				aria-label={labels.close}
				aria-hidden={collapsed ? 'true' : undefined}
				tabindex={collapsed ? -1 : undefined}
				onclick={() => onClose?.()}
				data-slot="right-panel-close"
			>
				<XIcon size={14} strokeWidth={2.3} aria-hidden="true" />
			</Button>
		{/if}
	</div>

	{#if navigation && !collapsed}
		<div class="shrink-0 border-b border-border-subtle">
			{@render navigation()}
		</div>
	{/if}

	{#if collapsed && collapsedIcon}
		<div class="flex justify-center py-4 text-muted-foreground" aria-hidden="true">
			{@render collapsedIcon()}
		</div>
	{/if}

	{#if !collapsed}
		<ScrollArea id={panelBodyId} class="min-h-0 flex-1" data-slot="right-panel-body">
			{#key surfaceKey}
				<div class={cn('right-panel-body-inner p-4', hasReentered && 'right-panel-swap')}>
					{#if children}
						{@render children()}
					{:else if labels.empty}
						<p class="py-8 text-left text-caption text-muted-foreground">
							{labels.empty}
						</p>
					{/if}
				</div>
			{/key}
		</ScrollArea>
	{:else}
		<div id={panelBodyId} hidden data-slot="right-panel-body"></div>
	{/if}

	{#if footer && !collapsed}
		<div
			class="shrink-0 border-t border-border-subtle bg-card px-4 py-3 empty:hidden"
			data-slot="right-panel-footer"
		>
			{@render footer()}
		</div>
	{/if}
</aside>

<style>
	.right-panel {
		width: var(--size-detail-panel, var(--size-control-rail-width));
		overflow: hidden;
		box-shadow: var(--shadow-detail-panel, var(--shadow-nav));
		container: right-panel / inline-size;
	}
	.right-panel-identity {
		display: flex;
		align-items: center;
		min-width: 0;
		color: var(--foreground);
	}
	.right-panel[data-open='false'] {
		width: 3.5rem;
	}
	.right-panel[data-resizable='true'] {
		width: 100%;
		min-width: 0;
	}
	.right-panel[data-resizable='true'][data-open='false'] {
		width: 3.5rem;
		min-width: 3.5rem;
	}
	.right-panel-body-inner {
		scrollbar-gutter: stable;
	}
	.right-panel :global([data-slot='right-panel-body'] [data-scroll-area-viewport]) {
		overscroll-behavior: contain;
	}
	.right-panel :global([data-slot='right-panel-body'] [data-scroll-area-content]) {
		min-width: 0;
		width: 100%;
	}
	.right-panel-swap {
		animation: right-panel-enter var(--duration-normal) var(--ease-out) both;
	}
	@keyframes right-panel-enter {
		from {
			opacity: 0;
			transform: translateX(8px);
		}
		to {
			opacity: 1;
			transform: translateX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.right-panel-swap {
			animation: none;
		}
	}
	.right-panel[data-open='true'] :global([data-slot='right-panel-toggle']) {
		order: 1;
		margin-left: auto;
	}
	.right-panel[data-open='true'] :global([data-slot='right-panel-back']) {
		order: 2;
	}
	.right-panel[data-open='true'] :global([data-slot='right-panel-close']) {
		order: 3;
	}
</style>
