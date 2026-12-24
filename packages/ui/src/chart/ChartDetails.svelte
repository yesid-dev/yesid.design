<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { ChartTooltipRow } from './ChartTooltip.svelte';

	export type ChartDetailRow = ChartTooltipRow;

	export interface ChartDetailAction {
		href: string;
		label: string;
		ariaLabel?: string;
	}

	export interface ChartDetailReading {
		key: string;
		heading: string;
		meta?: string;
		rows: readonly ChartDetailRow[];
		action?: ChartDetailAction;
	}

	export interface ChartDetailsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
		/** Accessible label for the interactive chart group or standalone detail region. */
		label?: string;
		/** Heading for a standalone focused-datum breakdown list. */
		heading?: string;
		/** Secondary metadata line under the heading in standalone mode. */
		meta?: string;
		/** Key/value breakdown rows for standalone inspection of a focused chart datum. */
		rows?: readonly ChartDetailRow[];
		/** Optional action link rendered below standalone breakdown rows. */
		action?: ChartDetailAction;
		/** Interactive readings bound to child chart marks for hover, keyboard, and touch inspection. */
		readings?: readonly ChartDetailReading[];
		/** CSS selector matching datum elements inside `children`. Defaults to `'[data-chart-datum]'`. */
		targets?: string;
		/** Suspends floating tooltip and touch inspection while another overlay is active. */
		suspended?: boolean;
		/** Optional chart markup wrapped for interactive datum inspection. */
		children?: Snippet;
		class?: string;
	}

	// Only one interactive chart tooltip stays open on a page at a time.
	let closeOpenTooltip: (() => void) | null = null;
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import { Portal } from 'bits-ui';
	import { cn } from '../cn/index.js';
	import type { FloatingRect } from '../internal/floating-placement.js';
	import {
		floatingPortalTarget,
		placeMeasuredSurface,
		unplacedSurface,
		watchFloatingDismissal,
		type FloatingSurfacePosition,
	} from '../internal/floating-surface.js';
	import ChartTooltip from './ChartTooltip.svelte';

	let {
		label,
		heading,
		meta,
		rows = [],
		action,
		readings = [],
		targets = '[data-chart-datum]',
		suspended = false,
		children,
		class: className,
		...rest
	}: ChartDetailsProps = $props();

	const id = $props.id();
	const popoverId = `${id}-details`;
	const headingId = `${popoverId}-heading`;
	const GAP = 12;
	const EDGE = 8;

	let active = $state(-1);
	let keyboard = $state(false);
	let xPct = $state(50);
	let yPct = $state(50);
	let activeAnchorRect = $state<FloatingRect | null>(null);
	let activeRoot: HTMLElement | null = null;
	const reading = $derived(readings[active]);
	const tooltipOpen = $derived(active >= 0);

	// Pinned touch-tap breakdown surface state.
	let pinnedReading = $state<ChartDetailReading | null>(null);
	let pinnedAnchorRect = $state<FloatingRect | null>(null);
	let pinned = $state<FloatingSurfacePosition>(unplacedSurface('top'));
	let pinnedSurface = $state<HTMLDivElement | null>(null);
	let pinnedTrigger = $state<HTMLElement | null>(null);
	const pinnedPortalTarget = $derived(floatingPortalTarget(pinnedTrigger));

	// Track touch/pen tap gestures across pointerdown -> pointerup -> compat mouse -> click.
	type PointerSource = 'mouse' | 'touch' | 'pen';
	let pendingTouch: {
		source: 'touch' | 'pen';
		pointerId: number;
		phase: 'down' | 'released' | 'mouseDownBeforeUp' | 'mouseDown' | 'mouseUp';
	} | null = null;
	let lastPointerType: PointerSource | '' = '';
	let dismissedOutside: { key: string; event: PointerEvent } | null = null;
	let ownScroll = false;
	let returningFocus = false;

	function recognizeSource(pointerType: unknown): PointerSource | null {
		if (pointerType === 'mouse' || pointerType === 'touch' || pointerType === 'pen') {
			return pointerType;
		}
		return null;
	}

	function isCoarseNoHover(): boolean {
		return (
			typeof window !== 'undefined' &&
			typeof window.matchMedia === 'function' &&
			window.matchMedia('(hover: none)').matches
		);
	}

	function notePointerDown(event: PointerEvent): void {
		if (dismissedOutside && dismissedOutside.event !== event) dismissedOutside = null;
		const source = recognizeSource(event.pointerType);
		lastPointerType = source ?? '';
		if (source === 'touch' || source === 'pen') {
			pendingTouch = { source, pointerId: event.pointerId, phase: 'down' };
		} else {
			pendingTouch = null;
		}
	}

	function notePointerUp(event: PointerEvent): void {
		if (
			pendingTouch &&
			pendingTouch.pointerId === event.pointerId &&
			(pendingTouch.phase === 'down' || pendingTouch.phase === 'mouseDownBeforeUp')
		) {
			pendingTouch.phase = pendingTouch.phase === 'mouseDownBeforeUp' ? 'mouseDown' : 'released';
		}
	}

	function notePointerCancel(event: PointerEvent): void {
		if (!pendingTouch || pendingTouch.pointerId === event.pointerId) {
			pendingTouch = null;
			lastPointerType = '';
		}
	}

	function noteMouseDown(): void {
		if (pendingTouch && (pendingTouch.phase === 'down' || pendingTouch.phase === 'released')) {
			pendingTouch.phase = pendingTouch.phase === 'down' ? 'mouseDownBeforeUp' : 'mouseDown';
		} else if (!pendingTouch) {
			lastPointerType = 'mouse';
		}
	}

	function noteMouseUp(): void {
		if (pendingTouch && pendingTouch.phase === 'mouseDown') {
			pendingTouch.phase = 'mouseUp';
		} else if (!pendingTouch) {
			lastPointerType = 'mouse';
		}
	}

	function consumeClick(event: MouseEvent): { isTouchTap: boolean; dismissedKey: string | null } {
		const dismissedKey = dismissedOutside?.key ?? null;
		dismissedOutside = null;
		const raw = recognizeSource((event as Partial<PointerEvent>).pointerType);
		let source: PointerSource | '' = '';
		if (raw === 'touch' || raw === 'pen') {
			source = raw;
		} else if (raw === 'mouse') {
			source = pendingTouch ? pendingTouch.source : 'mouse';
		} else if (pendingTouch) {
			source = pendingTouch.source;
		} else if (lastPointerType) {
			source = lastPointerType;
		} else if (event.detail > 0 && isCoarseNoHover()) {
			source = 'touch';
		}
		pendingTouch = null;
		lastPointerType = '';
		return { isTouchTap: source === 'touch' || source === 'pen', dismissedKey };
	}

	function hideTooltip(): void {
		active = -1;
		activeAnchorRect = null;
		activeRoot = null;
		if (closeOpenTooltip === hideTooltip) closeOpenTooltip = null;
	}

	function closePinned(restoreFocus = true): void {
		const trigger = pinnedTrigger;
		pinnedReading = null;
		pinnedAnchorRect = null;
		pinned = unplacedSurface('top');
		pinnedTrigger = null;
		if (restoreFocus && trigger && trigger.isConnected) {
			// A dismissed reading must not come back as a tooltip that takes the next Escape.
			returningFocus = true;
			trigger.focus({ preventScroll: true });
			returningFocus = false;
		}
	}

	function claimTooltip(): void {
		if (closeOpenTooltip !== hideTooltip) closeOpenTooltip?.();
		closeOpenTooltip = hideTooltip;
	}

	function indexOfDatum(root: HTMLElement, target: EventTarget | null, point?: MouseEvent): number {
		const direct = target instanceof Element ? target.closest(targets) : null;
		if (!direct && readings.length === 1) return 0;
		const hit =
			direct ??
			(point &&
			targets === '[data-chart-datum]' &&
			typeof document.elementsFromPoint === 'function'
				? document
						.elementsFromPoint(point.clientX, point.clientY)
						.map((element) => element.closest(targets))
						.find((element) => element && root.contains(element))
				: null);
		if (!hit || !root.contains(hit)) return readings.length === 1 ? 0 : -1;
		const explicit = hit.getAttribute('data-chart-datum');
		if (explicit !== null) return Number(explicit);
		return Array.from(root.querySelectorAll(targets)).indexOf(hit);
	}

	function anchorElement(root: HTMLElement, index: number): Element {
		const selector = `[data-chart-datum="${index}"]`;
		const first = root.querySelector(selector);
		if (first && first.getClientRects().length > 0) return first;
		const matches = root.querySelectorAll(selector);
		for (let i = 1; i < matches.length; i++) {
			if (matches[i]!.getClientRects().length > 0) return matches[i]!;
		}
		return root.querySelectorAll(targets)[index] ?? root;
	}

	function showTooltip(root: HTMLElement, index: number, scroll = false): void {
		if (!readings[index]) {
			hideTooltip();
			return;
		}
		const mark = anchorElement(root, index);
		claimTooltip();
		ownScroll = true;
		if (scroll && typeof mark.scrollIntoView === 'function') {
			mark.scrollIntoView({ inline: 'nearest', block: 'nearest' });
		}
		if (typeof requestAnimationFrame === 'function') {
			requestAnimationFrame(() => requestAnimationFrame(() => (ownScroll = false)));
		} else {
			ownScroll = false;
		}
		const box = root.getBoundingClientRect();
		const datum = mark.getBoundingClientRect();
		xPct = ((datum.left + datum.width / 2 - box.left) / Math.max(1, box.width)) * 100;
		yPct = ((datum.top + datum.height / 2 - box.top) / Math.max(1, box.height)) * 100;
		activeAnchorRect =
			datum.width > 0 || datum.height > 0
				? { x: datum.left, y: datum.top, width: datum.width, height: datum.height }
				: null;
		activeRoot = root;
		active = index;
	}

	function handlePointerMove(event: PointerEvent & { currentTarget: HTMLDivElement }): void {
		if (event.pointerType !== 'mouse' || pinnedReading !== null) return;
		keyboard = false;
		const index = indexOfDatum(event.currentTarget, event.target, event);
		if (index !== active) showTooltip(event.currentTarget, index);
	}

	function handleFocusIn(event: FocusEvent & { currentTarget: HTMLDivElement }): void {
		if (returningFocus || !(event.target instanceof Element) || !event.target.matches(':focus-visible')) return;
		keyboard = true;
		const index = indexOfDatum(event.currentTarget, event.target);
		showTooltip(event.currentTarget, Math.max(index, 0), true);
	}

	function handleKeyDown(event: KeyboardEvent & { currentTarget: HTMLDivElement }): void {
		if (event.target !== event.currentTarget || !readings.length) return;
		const last = readings.length - 1;
		const next =
			event.key === 'Home'
				? 0
				: event.key === 'End'
					? last
					: event.key === 'ArrowRight' || event.key === 'ArrowDown'
						? Math.min(last, active + 1)
						: event.key === 'ArrowLeft' || event.key === 'ArrowUp'
							? Math.max(0, active - 1)
							: null;
		if (next !== null) {
			event.preventDefault();
			keyboard = true;
			showTooltip(event.currentTarget, next, true);
		}
	}

	function handleActivate(event: MouseEvent & { currentTarget: HTMLDivElement }): void {
		const { isTouchTap, dismissedKey } = consumeClick(event);
		if (suspended || !isTouchTap) return;
		if (
			event.target instanceof Element &&
			event.target.closest('a,button,[role=button],input,select,summary')
		) {
			return;
		}
		const index = indexOfDatum(event.currentTarget, event.target, event);
		const nextReading = readings[index];
		if (!nextReading) return;
		if (dismissedKey === nextReading.key || pinnedReading?.key === nextReading.key) {
			closePinned(false);
			return;
		}
		const root = event.currentTarget;
		const mark = anchorElement(root, index);
		const rect = mark.getBoundingClientRect();
		closeOpenTooltip?.();
		hideTooltip();
		pinnedTrigger = root;
		pinnedAnchorRect =
			rect.width > 0 || rect.height > 0
				? { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
				: { x: rect.left, y: rect.top, width: 0, height: 0 };
		pinnedReading = nextReading;
	}

	function handlePinnedFocusOut(event: FocusEvent): void {
		const destination = event.relatedTarget;
		const currentTarget = event.currentTarget;
		if (
			!(destination instanceof Node) ||
			!(currentTarget instanceof Node) ||
			!currentTarget.contains(destination)
		) {
			closePinned(false);
		}
	}

	$effect(() => {
		if (suspended) {
			hideTooltip();
			closePinned(false);
		}
	});

	$effect(() => {
		if (!pinnedReading || !pinnedSurface || !pinnedAnchorRect) {
			pinned = unplacedSurface('top');
			return;
		}
		pinned = placeMeasuredSurface({
			surface: pinnedSurface,
			portalTarget: pinnedPortalTarget,
			anchor: pinnedAnchorRect,
			preferredSide: 'top',
			gap: GAP,
			edgePadding: EDGE,
		});
	});

	$effect(() => {
		if (!pinnedReading || !pinnedSurface) return;
		const activeKey = pinnedReading.key;
		return watchFloatingDismissal({
			surface: pinnedSurface,
			onDismiss(reason, event) {
				closePinned(reason === 'escape');
				if (reason === 'outside-press' && event instanceof PointerEvent) {
					dismissedOutside = { key: activeKey, event };
				}
			},
		});
	});

	$effect(() => {
		if (!tooltipOpen) return;
		return watchFloatingDismissal({
			surface: () => document.getElementById(id),
			contains: () => [activeRoot, document.getElementById(id)],
			ignoreScroll: () => ownScroll,
			onDismiss: hideTooltip,
		});
	});

	$effect(() => {
		if (!pinnedReading || !pinned.placed || !pinnedSurface) return;
		const element = pinnedSurface;
		let canceled = false;
		void tick().then(() => {
			if (!canceled && element.isConnected) {
				element.focus({ preventScroll: true });
			}
		});
		return () => {
			canceled = true;
		};
	});
</script>

{#snippet breakdown(
	titleText: string | undefined,
	titleId: string | undefined,
	metaText: string | undefined,
	detailRows: readonly ChartDetailRow[],
	detailAction: ChartDetailAction | undefined,
)}
	{#if titleText}
		<p id={titleId} class="chart-details__heading">{titleText}</p>
	{/if}
	{#if metaText}
		<p class="chart-details__meta">{metaText}</p>
	{/if}
	{#if detailRows.length > 0}
		<dl class="chart-details__list">
			{#each detailRows as row, index (`${row.label}-${index}`)}
				<div class="chart-details__row">
					{#if row.label || row.colorVar}
						<dt class="chart-details__term">
							{#if row.colorVar}
								<span
									class="chart-details__swatch"
									data-swatch
									style:background={row.colorVar}
									aria-hidden="true"
								></span>
							{/if}
							{row.label}
						</dt>
					{/if}
					<dd
						class="chart-details__value"
						class:chart-details__value--note={!row.label && !row.colorVar}
					>
						{row.value}
					</dd>
				</div>
			{/each}
		</dl>
	{/if}
	{#if detailAction}
		<a
			href={detailAction.href}
			class="chart-details__action"
			aria-label={detailAction.ariaLabel}
		>
			{detailAction.label}
		</a>
	{/if}
{/snippet}

{#if children}
	<ChartTooltip
		{...rest}
		{id}
		class={className}
		open={Boolean(reading) && pinnedReading === null && !suspended}
		{xPct}
		{yPct}
		anchorRect={activeAnchorRect}
		heading={reading?.heading}
		rows={reading ? reading.rows : []}
		role="group"
		aria-label={label}
		aria-describedby={reading && pinnedReading === null && !suspended ? id : undefined}
		aria-keyshortcuts={readings.length > 1
			? 'ArrowLeft ArrowRight ArrowUp ArrowDown Home End'
			: undefined}
		tabindex={readings.length ? 0 : undefined}
		data-chart-details={readings.length ? '' : undefined}
		onpointermove={handlePointerMove}
		onpointerdown={notePointerDown}
		onpointerup={notePointerUp}
		onpointercancel={notePointerCancel}
		onmousedown={noteMouseDown}
		onmouseup={noteMouseUp}
		onpointerleave={() => {
			if (!keyboard) hideTooltip();
		}}
		onfocusin={handleFocusIn}
		onfocusout={hideTooltip}
		onkeydown={handleKeyDown}
		onclick={handleActivate}
	>
		{@render children()}
	</ChartTooltip>

	{#if pinnedReading}
		<Portal to={pinnedPortalTarget}>
			<div
				bind:this={pinnedSurface}
				id={popoverId}
				class="chart-details-popover"
				class:chart-details-popover--placed={pinned.placed}
				data-slot="chart-details-popover"
				data-placed={pinned.placed}
				data-side={pinned.side}
				data-avoids-anchor={pinned.avoidsAnchor ? 'true' : 'false'}
				role="region"
				aria-labelledby={headingId}
				tabindex="-1"
				style:left={`${pinned.left}px`}
				style:top={`${pinned.top}px`}
				onfocusout={handlePinnedFocusOut}
			>
				{@render breakdown(
					pinnedReading.heading,
					headingId,
					pinnedReading.meta,
					pinnedReading.rows,
					pinnedReading.action,
				)}
			</div>
		</Portal>
	{/if}
{:else}
	<div
		{...rest}
		class={cn('chart-details', className)}
		data-slot="chart-details"
		role={rest.role ?? (label || heading ? 'region' : undefined)}
		aria-label={label}
		aria-labelledby={!label && heading ? headingId : rest['aria-labelledby']}
	>
		{@render breakdown(heading, heading ? headingId : undefined, meta, rows, action)}
	</div>
{/if}

<style>
	.chart-details {
		box-sizing: border-box;
		min-inline-size: 0;
		padding: 0.75rem;
		color: var(--popover-foreground);
		background: var(--popover);
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		box-shadow: var(--shadow-card);
		overflow-wrap: anywhere;
	}

	.chart-details-popover {
		position: fixed;
		z-index: var(--z-overlay);
		pointer-events: auto;
		box-sizing: border-box;
		inline-size: max-content;
		max-inline-size: min(22rem, calc(100vw - 16px));
		max-block-size: calc(100dvh - 16px);
		overflow: auto;
		overscroll-behavior: contain;
		padding: 0.75rem;
		visibility: hidden;
		color: var(--popover-foreground);
		background: var(--popover);
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		box-shadow: var(--shadow-card);
		overflow-wrap: anywhere;
	}

	.chart-details-popover--placed {
		visibility: visible;
		animation: chart-details-in var(--duration-fast) var(--ease-out) both;
	}

	.chart-details__heading,
	.chart-details__meta {
		margin: 0;
	}

	.chart-details__heading {
		font-family: var(--font-mono);
		font-size: var(--text-caption);
		font-weight: 650;
		color: var(--popover-foreground);
	}

	.chart-details__meta {
		margin-block-start: 0.2rem;
		font-size: var(--text-micro);
		color: var(--muted-foreground);
	}

	.chart-details__list {
		display: grid;
		gap: 0.35rem;
		margin: 0.625rem 0 0;
	}

	.chart-details__list:first-child {
		margin-block-start: 0;
	}

	.chart-details__row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: baseline;
		gap: 1rem;
	}

	.chart-details__term {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-inline-size: 0;
		font-size: var(--text-caption);
		color: var(--muted-foreground);
	}

	.chart-details__swatch {
		flex: none;
		inline-size: 0.55rem;
		block-size: 0.55rem;
		border-radius: var(--radius-sm);
	}

	.chart-details__value {
		margin: 0;
		font-family: var(--font-mono);
		font-size: var(--text-caption);
		font-variant-numeric: tabular-nums;
		text-align: end;
		color: var(--popover-foreground);
	}

	.chart-details__value--note {
		grid-column: 1 / -1;
		font-family: var(--font-body);
		text-align: start;
	}

	.chart-details__action {
		display: inline-flex;
		align-items: center;
		min-block-size: var(--size-tap-min);
		margin-block-start: 0.5rem;
		font-family: var(--font-mono);
		font-size: var(--text-caption);
		font-weight: 650;
		/* dataviz-allow: interactive */
		color: var(--primary);
		text-decoration: underline;
		text-underline-offset: 0.2em;
		border-radius: var(--radius-sm);
	}

	.chart-details__action:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}

	@keyframes chart-details-in {
		from {
			opacity: 0;
			transform: translateY(0.2rem);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.chart-details-popover--placed {
			animation: none;
		}
	}
</style>
