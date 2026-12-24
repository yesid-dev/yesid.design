<!--
  A page's controls rail. It is sticky in a wide layout and becomes a draggable bottom sheet when
  compact, opened by its floating pill (or controlled via `open` / `openSheet()` when `showPill` is
  false). AppFrame supplies its container breakpoint; a standalone rail uses the viewport. The same
  rail element stays mounted in both presentations, so its state survives. `rail` receives
  `closeSheet` and the current `presentation`; a hash link inside the open sheet closes it.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type SurfaceRailPresentation = 'desktop' | 'mobile';
	export type SurfaceRailDetent = 'compact' | 'mid' | 'tall';

	export interface SurfaceRailContext {
		closeSheet: () => void;
		presentation: SurfaceRailPresentation;
	}

	export interface SurfaceRailProps {
		rail: Snippet<[SurfaceRailContext]>;
		label: string;
		/** Current selection, shown in the pill after the label. */
		summary?: string;
		openAria: string;
		closeAria: string;
		/** Hides the pill and closes the mobile sheet while false. */
		mobileVisible?: boolean;
		/** Renders the default floating mobile pill. Set false when a caller owns the trigger. */
		showPill?: boolean;
		/** Controlled or bindable mobile sheet open state. */
		open?: boolean;
		/** Fired when the mobile sheet opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Active mobile sheet height detent. Defaults to 'mid'. */
		detent?: SurfaceRailDetent;
		/** Fired when the user drags or keys the mobile sheet to a new detent. */
		ondetentchange?: (detent: SurfaceRailDetent) => void;
		/** Accessible label for the draggable top resize handle. Defaults to `label`. */
		handleLabel?: string;
		class?: string;
	}
</script>

<script lang="ts">
	import { getContext, onMount, tick, untrack } from 'svelte';
	import XIcon from '@lucide/svelte/icons/x';
	import { cn } from '../cn/index.js';
	import ChevronToggle from '../brand/ChevronToggle.svelte';
	import { Dialog } from 'bits-ui';
	import { desktop } from '../state/desktop.js';
	import { observeSize } from '@yesid/motion/utils/scroll';
	import { detentKeyNext, type SheetDetent } from '../primitives/sheet/detents.js';
	import { sheetDrag } from '../primitives/sheet/drag.js';
	import { frameRailLayout } from './frame-rail-layout.js';
	import { hideRailBackground } from './rail-modal-background.js';

	const RAIL_DETENTS: readonly (SheetDetent & { id: SurfaceRailDetent; dvh: string })[] = [
		{ id: 'compact', size: '42%', dvh: '42dvh', label: '42%' },
		{ id: 'mid', size: '68%', dvh: '68dvh', label: '68%' },
		{ id: 'tall', size: '100%', dvh: '100dvh', label: '100%' },
	];

	let {
		rail,
		label,
		summary,
		openAria,
		closeAria,
		mobileVisible = true,
		showPill = true,
		open = $bindable(false),
		onOpenChange,
		detent = $bindable<SurfaceRailDetent>('mid'),
		ondetentchange,
		handleLabel,
		class: className,
	}: SurfaceRailProps = $props();

	let sheetPresent = $state(false);
	let mounted = $state(false);
	let dragHeight = $state<number>();
	let customHeight = $state<number>();
	let resized = $state(false);
	let pillBtn = $state<HTMLButtonElement>();
	let carrier = $state<HTMLDivElement>();
	let railEl = $state<HTMLElement>();
	let bodyEl = $state<HTMLDivElement>();
	let lastFocused: HTMLElement | undefined;
	let returnFocusEl: HTMLElement | undefined;
	const railId = $props.id();
	const isDesktop = getContext<(() => boolean) | undefined>(frameRailLayout) ?? (() => desktop.current);
	const presentation = $derived<SurfaceRailPresentation>(isDesktop() ? 'desktop' : 'mobile');
	// CSS owns the initial responsive layout before the frame has measured its width.
	const compact = $derived(mounted && presentation === 'mobile');
	const pillVisible = $derived(mobileVisible && showPill);
	const detentIndex = $derived(Math.max(0, RAIL_DETENTS.findIndex((item) => item.id === detent)));
	const activeDetent = $derived(RAIL_DETENTS[detentIndex]!);
	const explicitHeight = $derived.by(() => {
		if (!compact) return undefined;
		if (dragHeight !== undefined) return `clamp(var(--surface-rail-min-height), ${dragHeight}px, var(--surface-rail-max-height))`;
		if (customHeight !== undefined) return `clamp(var(--surface-rail-min-height), ${customHeight}px, var(--surface-rail-max-height))`;
		if (resized || detent !== 'mid') return `min(${activeDetent.dvh}, var(--surface-rail-max-height))`;
		return undefined;
	});
	const maxSheetHeight = $derived.by(() => {
		if (!compact) return undefined;
		if (dragHeight !== undefined || customHeight !== undefined) return 'var(--surface-rail-max-height)';
		return `min(${activeDetent.dvh}, var(--surface-rail-max-height))`;
	});

	function captureReturnFocus(): void {
		const active = document.activeElement;
		if (active instanceof HTMLElement && active !== document.body && active !== document.documentElement && !carrier?.contains(active)) {
			returnFocusEl = active;
		}
	}

	interface SheetBounds {
		readonly min: number | undefined;
		readonly max: number | undefined;
	}

	let cachedSheetBounds: SheetBounds | null = null;

	function measureSheetBounds(rail: HTMLElement): SheetBounds {
		const prevTransitionProperty = rail.style.transitionProperty;
		const prevHeight = rail.style.height;
		const prevMaxHeight = rail.style.maxHeight;
		rail.style.transitionProperty = 'transform, opacity';
		rail.style.maxHeight = 'var(--surface-rail-max-height)';
		rail.style.height = 'var(--surface-rail-min-height)';
		const min = Number.parseFloat(getComputedStyle(rail).height);
		rail.style.height = 'var(--surface-rail-max-height)';
		const max = Number.parseFloat(getComputedStyle(rail).height);
		rail.style.height = prevHeight;
		rail.style.maxHeight = prevMaxHeight;
		void getComputedStyle(rail).height;
		rail.style.transitionProperty = prevTransitionProperty;
		return {
			min: Number.isFinite(min) && min > 0 ? min : undefined,
			max: Number.isFinite(max) && max > 0 ? max : undefined,
		};
	}

	function ensureSheetBounds(): SheetBounds {
		if (cachedSheetBounds !== null) return cachedSheetBounds;
		if (!railEl) return { min: undefined, max: undefined };
		cachedSheetBounds = measureSheetBounds(railEl);
		return cachedSheetBounds;
	}

	const readMinSheetHeight = () => ensureSheetBounds().min;
	const readMaxSheetHeight = () => ensureSheetBounds().max;

	$effect(() => {
		const rail = railEl;
		const host = carrier;
		void pillVisible;
		void detent;
		cachedSheetBounds = null;
		if (!compact || !open || !rail || !host) return;

		const view = rail.ownerDocument.defaultView;
		const visualViewport = view?.visualViewport;
		let frame = 0;
		const updateBounds = () => {
			frame = 0;
			if (untrack(() => dragHeight !== undefined)) return;
			cachedSheetBounds = measureSheetBounds(rail);
		};
		const scheduleBounds = () => {
			if (!view) {
				updateBounds();
				return;
			}
			if (frame) return;
			frame = view.requestAnimationFrame(updateBounds);
		};
		scheduleBounds();
		const stopCarrier = observeSize(host, scheduleBounds);
		const stopRoot = observeSize(document.documentElement, scheduleBounds);
		view?.addEventListener('resize', scheduleBounds);
		visualViewport?.addEventListener('resize', scheduleBounds);
		return () => {
			if (frame) view?.cancelAnimationFrame(frame);
			stopCarrier();
			stopRoot();
			view?.removeEventListener('resize', scheduleBounds);
			visualViewport?.removeEventListener('resize', scheduleBounds);
		};
	});

	onMount(() => { mounted = true; });

	$effect(() => {
		if (open && compact && mobileVisible) {
			if (!sheetPresent) captureReturnFocus();
			sheetPresent = true;
		}
	});

	$effect(() => {
		if (compact && sheetPresent && carrier) return hideRailBackground(carrier);
	});

	function focusOnOpen(event: Event): void {
		const rail = railEl;
		const port = bodyEl ?? rail;
		const initialFocus = rail?.querySelector<HTMLElement>('[data-rail-initial-focus]');
		const previous = rail?.contains(lastFocused ?? null) ? lastFocused : undefined;
		if (!rail || !port || (!initialFocus && !previous)) return;

		event.preventDefault();
		void tick().then(() => {
			if (!open || rail.contains(document.activeElement)) return;
			if (previous) {
				const control = previous.getBoundingClientRect();
				const box = port.getBoundingClientRect();
				if (control.height > 0 && control.width > 0 &&
					control.top >= box.top && control.bottom <= box.bottom &&
					control.left >= box.left && control.right <= box.right &&
					getComputedStyle(previous).visibility === 'visible') {
					previous.focus({ preventScroll: true });
					if (document.activeElement === previous) return;
				}
			}

			// The default control can sit above the retained scroll position.
			(initialFocus ?? previous)?.focus();
			if (!rail.contains(document.activeElement)) rail.focus({ preventScroll: true });
		});
	}

	function setOpen(next: boolean): void {
		const allowed = next && !isDesktop() && mobileVisible;
		if (allowed && !sheetPresent) captureReturnFocus();
		if (allowed) sheetPresent = true;
		if (open === allowed) return;
		open = allowed;
		onOpenChange?.(allowed);
	}

	export function openSheet(): void {
		setOpen(true);
	}

	export function closeSheet(): void {
		setOpen(false);
	}

	function changeDetent(nextIndex: number, keepCustom = false): void {
		const next = RAIL_DETENTS[nextIndex];
		if (!next) return;
		resized = true;
		if (!keepCustom) customHeight = undefined;
		if (next.id === detent) return;
		detent = next.id;
		ondetentchange?.(next.id);
	}

	function cycleDetent(): void {
		changeDetent((detentIndex + 1) % RAIL_DETENTS.length);
	}

	function handleResizeKey(event: KeyboardEvent): void {
		const next = detentKeyNext(event.key, detentIndex, RAIL_DETENTS.length);
		if (next === null) return;
		event.preventDefault();
		changeDetent(next);
	}

	$effect(() => {
		if ((!isDesktop() && mobileVisible) || (!sheetPresent && !open)) return;
		const focusWasInSheet = railEl?.contains(document.activeElement);
		setOpen(false);
		sheetPresent = false;
		dragHeight = undefined;
		customHeight = undefined;
		returnFocusEl = undefined;
		if (!isDesktop() || !focusWasInSheet) return;

		void tick().then(() => {
			const candidates = railEl?.querySelectorAll<HTMLElement>(
				'button, a, select, input, [tabindex]:not([tabindex="-1"])',
			);
			const next = Array.from(candidates ?? []).find((candidate) => candidate.getClientRects().length);
			(next ?? railEl)?.focus({ preventScroll: true });
		});
	});
</script>

<Dialog.Root bind:open={() => open, setOpen} onOpenChangeComplete={(next) => {
	if (next) return;
	const restoreTarget = pillVisible ? pillBtn : returnFocusEl;
	returnFocusEl = undefined;
	sheetPresent = false;
	dragHeight = undefined;
	if (isDesktop() || !mobileVisible) return;
	void tick().then(() => {
		if (open || isDesktop() || !mobileVisible) return;
		const active = document.activeElement;
		const focusMovedOutside =
			active instanceof HTMLElement &&
			active !== document.body &&
			active !== document.documentElement &&
			active.isConnected &&
			!railEl?.contains(active);
		if (focusMovedOutside) return;
		if (restoreTarget?.isConnected) {
			restoreTarget.focus({ preventScroll: true });
		}
	});
}}>
	<div
		bind:this={carrier}
		class="surface-rail-carrier"
		data-slot={mobileVisible ? 'surface-rail-mobile' : undefined}
		data-pill={pillVisible ? 'true' : 'false'}
		data-open={open}
		data-present={sheetPresent}
	>
		{#if pillVisible}
			<button
				bind:this={pillBtn}
				type="button"
				class="tap-press surface-rail-pill glass-chrome"
				onclick={() => setOpen(!open)}
				aria-haspopup="dialog"
				aria-controls={railId}
				aria-expanded={open}
				aria-label={`${label}${summary ? ` ${summary}` : ''} · ${open ? closeAria : openAria}`}
			>
				<span class="surface-rail-pill-copy">
					<span class="surface-rail-pill-label">{label}</span>
					{#if summary}
						<span class="surface-rail-pill-summary" data-summary={summary} aria-hidden="true">
							<span class="surface-rail-pill-summary-space">
								<span class="surface-rail-pill-summary-text">{summary}</span>
							</span>
						</span>
					{/if}
				</span>
				<ChevronToggle open={open} size="sm" direction="down" />
			</button>
		{/if}

		<Dialog.Overlay forceMount class="surface-rail-scrim" />
		<!-- The fixed scrim and scroll container block scroll chaining without restyling body. -->
		<Dialog.Content
			id={railId}
			forceMount
			preventScroll={false}
			preventOverflowTextSelection={false}
			onInteractOutside={(event) => {
				if (event.target instanceof Node && pillBtn?.contains(event.target)) event.preventDefault();
			}}
			onOpenAutoFocus={focusOnOpen}
			onCloseAutoFocus={(event) => event.preventDefault()}
		>
			{#snippet child({ props })}
				<aside
					{...props}
					bind:this={railEl}
					use:sheetDrag={() => ({
						detents: compact && open ? RAIL_DETENTS : [],
						change: changeDetent,
						minHeight: readMinSheetHeight,
						maxHeight: readMaxSheetHeight,
						commit: (committedHeight, nextIndex) => {
							customHeight = committedHeight;
							changeDetent(nextIndex, committedHeight !== undefined);
						},
						height: (value) => {
							dragHeight = value;
							if (value !== undefined) resized = true;
						},
					})}
					class={cn('surface-rail', compact && 'surface-rail--mobile surface-rail-sheet', className)}
					role={compact ? 'dialog' : undefined}
					aria-modal={sheetPresent ? 'true' : undefined}
					aria-label={label}
					aria-hidden={compact && !sheetPresent ? 'true' : undefined}
					inert={compact && !sheetPresent}
					tabindex="-1"
					data-slot="surface-rail"
					data-detent={compact ? activeDetent.id : undefined}
					data-dragging={dragHeight !== undefined ? 'true' : undefined}
					data-custom-height={customHeight !== undefined ? 'true' : undefined}
					style:contain={compact ? 'layout style' : undefined}
					style:pointer-events={compact && !open ? 'none' : 'auto'}
					style:height={explicitHeight}
					style:max-height={maxSheetHeight}
					onfocusin={(event) => {
						if (open && event.target instanceof HTMLElement && event.target !== railEl) {
							lastFocused = event.target;
						}
					}}
					onclick={(event) => {
						if (open && event.target instanceof Element && event.target.closest('a[href^="#"]')) {
							closeSheet();
						}
					}}
				>
					{#if compact}
						<div class="surface-rail-sheet-header" data-slot="surface-rail-header">
							<button
								type="button"
								data-slot="surface-rail-close"
								data-rail-initial-focus
								class="surface-rail-close"
								aria-label={closeAria}
								onclick={closeSheet}
							>
								<XIcon size={18} aria-hidden="true" />
							</button>
							<div
								data-slot="surface-rail-handle"
								data-sheet-handle
								role="slider"
								tabindex="0"
								aria-label={handleLabel ?? label}
								aria-orientation="vertical"
								aria-valuemin={0}
								aria-valuemax={RAIL_DETENTS.length - 1}
								aria-valuenow={detentIndex}
								aria-valuetext={activeDetent.label}
								class="surface-rail-handle"
								onkeydown={handleResizeKey}
								onclick={cycleDetent}
							>
								<span class="surface-rail-handle-bar" aria-hidden="true"></span>
							</div>
						</div>
					{/if}
					<div bind:this={bodyEl} class="surface-rail-body" data-slot="surface-rail-body">
						{@render rail({ closeSheet, presentation })}
					</div>
				</aside>
			{/snippet}
		</Dialog.Content>
	</div>
</Dialog.Root>

<style>
	.surface-rail {
		--surface-rail-gap: 1rem;
		display: var(--app-frame-rail-display, none);
		flex-direction: column;
		gap: var(--surface-rail-gap);
	}
	.surface-rail:not(.surface-rail--mobile) {
		position: sticky;
		top: var(--chrome-offset, 0px);
		align-self: start;
		max-height: calc(100dvh - var(--chrome-offset, 0px) - 1rem);
		overflow-y: auto;
		overscroll-behavior: contain;
		z-index: var(--z-rail);
	}
	.surface-rail-body {
		display: contents;
	}
	.surface-rail > :global(*),
	.surface-rail-body > :global(*) {
		flex: none;
	}
	.surface-rail-carrier {
		/* base.css owns the bottom dock: the inset and this pill's place in the stack. A page lifts the
		   rail above its own bottom bar with --surface-rail-stack-offset. */
		--surface-rail-bottom: calc(
			var(--bottom-dock-inset, calc(20px + env(safe-area-inset-bottom, 0px))) + var(--bottom-dock-offset, 0px) + var(--surface-rail-stack-offset, 0px)
		);
		--surface-rail-pill-default: flex;
		display: var(--app-frame-rail-carrier-display, block);
		position: fixed;
		bottom: var(--surface-rail-bottom);
		left: var(--surface-rail-left, 0px);
		right: var(--surface-rail-right, 0px);
		pointer-events: none;
		z-index: var(--z-sheet);
	}
	.surface-rail-carrier[data-pill='false'] {
		--surface-rail-bottom: calc(0.5rem + env(safe-area-inset-bottom, 0px) + var(--surface-rail-stack-offset, 0px));
	}
	@media (min-width: 1024px) {
		.surface-rail-carrier {
			--surface-rail-pill-default: none;
			display: var(--app-frame-rail-carrier-display, contents);
		}
		.surface-rail {
			display: var(--app-frame-rail-display, flex);
		}
	}

	/* Clean hairline/border separation with zero downward box-shadow. */
	.surface-rail-sheet {
		border: 1px solid var(--border-brand);
		background: var(--background);
		box-shadow: none;
	}

	.surface-rail-pill {
		display: var(--app-frame-pill-display, var(--surface-rail-pill-default));
		position: relative;
		z-index: 2;
		align-items: center;
		gap: 0.5rem;
		padding: 0.625rem 1.125rem;
		min-height: 44px;
		max-width: calc(100% - 2rem);
		margin-inline: auto;
		pointer-events: auto;
		border-radius: var(--radius-pill);
		cursor: pointer;
		touch-action: manipulation;
		white-space: nowrap;
		font-family: var(--font-mono);
	}
	.surface-rail-pill-copy {
		display: grid;
		grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
		align-items: center;
		min-inline-size: 0;
	}
	.surface-rail-pill-label {
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: var(--text-caption);
		color: var(--foreground);
	}
	.surface-rail-pill-summary {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		font-size: var(--text-micro);
		letter-spacing: var(--tracking-eyebrow);
		text-transform: uppercase;
		color: var(--accent-text);
	}
	/* An inline-size container has no intrinsic width. Size its track with a hidden
	   copy so the pill still hugs the full summary when there is room. */
	.surface-rail-pill-summary::before {
		content: attr(data-summary);
		visibility: hidden;
		padding-inline-start: 0.5rem;
	}
	.surface-rail-pill-summary::before,
	.surface-rail-pill-summary-space {
		grid-area: 1 / 1;
		overflow: hidden;
	}
	.surface-rail-pill-summary-space {
		container: rail-summary / inline-size;
	}
	.surface-rail-pill-summary-text {
		display: block;
		margin-inline-start: 0.5rem;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	@container rail-summary (inline-size < calc(0.5rem + 1ch)) {
		.surface-rail-pill-summary-text { visibility: hidden; }
	}
	.surface-rail.surface-rail-sheet {
		--surface-rail-min-height: min(
			calc(100dvh - var(--surface-rail-bottom) - 100% - 4px - 0.25rem),
			calc(var(--size-tap-min) * 3)
		);
		--surface-rail-max-height: max(
			var(--surface-rail-min-height),
			calc(100dvh - var(--surface-rail-sheet-clearance, max(env(safe-area-inset-top, 0px), 0.5rem)) -
				var(--surface-rail-bottom) - 100% - 4px)
		);
		display: flex;
		gap: 0;
		position: absolute;
		left: 50%;
		translate: -50% 0;
		bottom: calc(100% + 4px);
		width: min(34rem, calc(100% - 0.75rem));
		max-height: min(68dvh, var(--surface-rail-max-height));
		z-index: 1;
		overflow: hidden;
		padding: 0;
		border-radius: var(--radius-xl);
		transform-origin: bottom center;
	}
	.surface-rail.surface-rail-sheet[data-detent='compact'] {
		max-height: min(42dvh, var(--surface-rail-max-height));
	}
	.surface-rail.surface-rail-sheet[data-detent='tall'],
	.surface-rail.surface-rail-sheet[data-dragging='true'],
	.surface-rail.surface-rail-sheet[data-custom-height='true'] {
		max-height: var(--surface-rail-max-height);
	}
	.surface-rail-carrier[data-pill='false'] > .surface-rail.surface-rail-sheet {
		--surface-rail-min-height: min(
			calc(100dvh - var(--surface-rail-bottom) - 0.25rem),
			calc(var(--size-tap-min) * 3)
		);
		--surface-rail-max-height: max(
			var(--surface-rail-min-height),
			calc(100dvh - var(--surface-rail-sheet-clearance, max(env(safe-area-inset-top, 0px), 0.5rem)) -
				var(--surface-rail-bottom))
		);
		bottom: 0;
	}
	.surface-rail-sheet-header {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		flex: none;
		min-block-size: var(--size-tap-min);
		padding-inline: var(--size-tap-min);
		border-block-end: 1px solid var(--border-subtle);
		touch-action: none;
	}
	.surface-rail-handle {
		display: flex;
		align-items: center;
		justify-content: center;
		inline-size: 100%;
		block-size: var(--size-tap-min);
		cursor: ns-resize;
		touch-action: none;
		border-radius: var(--radius-sm);
	}
	.surface-rail-handle:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: -2px;
	}
	.surface-rail-handle-bar {
		display: block;
		inline-size: 2.5rem;
		block-size: 0.25rem;
		border-radius: var(--radius-pill);
		background: var(--muted-foreground);
		transition: background-color var(--duration-fast) var(--ease-default);
	}
	.surface-rail-handle:hover .surface-rail-handle-bar,
	.surface-rail-sheet[data-dragging='true'] .surface-rail-handle-bar {
		background: var(--primary);
	}
	.surface-rail-close {
		position: absolute;
		inset-block-start: 0;
		inset-inline-end: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		inline-size: var(--size-tap-min);
		block-size: var(--size-tap-min);
		border: 0;
		border-radius: var(--radius-md);
		background: transparent;
		color: var(--muted-foreground);
		cursor: pointer;
		transition: color var(--duration-fast) var(--ease-default), background-color var(--duration-fast) var(--ease-default);
	}
	.surface-rail-close:hover {
		color: var(--foreground);
		background: var(--muted);
	}
	.surface-rail-close:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: -2px;
	}
	.surface-rail-sheet .surface-rail-body {
		display: flex;
		flex-direction: column;
		gap: var(--surface-rail-gap);
		flex: 1 1 auto;
		min-block-size: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		touch-action: pan-y;
		padding: min(0.75rem, 12px) min(1rem, 16px) min(1rem, 16px);
	}
	.surface-rail-carrier > :global(.surface-rail-scrim) {
		position: fixed;
		inset: 0;
		overflow: hidden;
		overscroll-behavior: contain;
		touch-action: none;
		background: var(--scrim, color-mix(in srgb, var(--background) 70%, transparent));
	}
	.surface-rail-carrier > :is(.surface-rail-sheet, :global(.surface-rail-scrim)) {
		opacity: 0;
	}
	.surface-rail-carrier[data-present='false'] > :is(.surface-rail-sheet, :global(.surface-rail-scrim)) {
		visibility: hidden;
	}
	.surface-rail-carrier[data-present='true'] > :global(.surface-rail-scrim) {
		pointer-events: auto;
	}
	.surface-rail-carrier[data-open='true'] > :is(.surface-rail-sheet, :global(.surface-rail-scrim)) {
		opacity: 1;
	}
	@media (prefers-reduced-motion: no-preference) {
		.surface-rail-carrier > :global(.surface-rail-scrim) {
			transition: opacity 120ms var(--ease-out);
		}
		.surface-rail-carrier > .surface-rail-sheet {
			will-change: transform, opacity;
			transform: translateY(12px) scale(0.98);
			transition: transform 120ms var(--ease-out), opacity 120ms var(--ease-out), height var(--duration-normal) var(--ease-out);
		}
		.surface-rail-carrier > .surface-rail-sheet[data-dragging='true'] {
			transition-duration: 0s;
		}
		.surface-rail-carrier[data-open='true'] > :is(.surface-rail-sheet, :global(.surface-rail-scrim)) {
			transition-duration: 180ms;
		}
		.surface-rail-carrier[data-open='true'] > .surface-rail-sheet[data-dragging='true'] {
			transition-duration: 0s;
		}
		.surface-rail-carrier[data-open='true'] > .surface-rail-sheet {
			transform: translateY(0) scale(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.surface-rail-handle-bar,
		.surface-rail-close {
			transition: none;
		}
	}
</style>
