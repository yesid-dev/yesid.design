import {
	placeFloatingSurface,
	type FloatingAnchor,
	type FloatingPlacementResult,
	type FloatingRect,
	type FloatingSide,
} from './floating-placement.js';

export interface FloatingSurfacePosition {
	readonly placed: boolean;
	readonly left: number;
	readonly top: number;
	readonly side: FloatingSide;
	readonly avoidsAnchor: boolean;
}

export interface FloatingSurfacePlacementOptions {
	/** Floating element to measure and position. */
	readonly surface: HTMLElement | null | undefined;
	/** Anchor element, bounding box, or point to keep uncovered. */
	readonly anchor: FloatingAnchor | Element | null | undefined;
	/** Portal host returned by `floatingPortalTarget`, when mounted inside a dialog. */
	readonly portalTarget?: HTMLElement | undefined;
	/** First side to attempt before flipping or shifting. Defaults to `'top'`. */
	readonly preferredSide?: FloatingSide;
	/** Gap in CSS pixels between anchor and surface. Defaults to `12`. */
	readonly gap?: number;
	/** Margin in CSS pixels inside bounds. Defaults to `8`. */
	readonly edgePadding?: number;
	/** Optional viewport-space obstacle rectangles to avoid. */
	readonly obstacles?: readonly FloatingRect[];
	/** Optional container (such as a card) to keep the surface horizontally inside when a clear placement fits. */
	readonly containWithin?: Element | null | undefined;
}

export type FloatingDismissReason = 'escape' | 'outside-press' | 'scroll' | 'resize';

export interface FloatingDismissalOptions {
	/** Floating element (or getter for lazily mounted portals) whose internal scroll does not dismiss. */
	readonly surface?: Element | null | (() => Element | null | undefined);
	/** Elements that count as inside for outside-press checks. Defaults to `[surface]`. */
	readonly contains?:
		| readonly (Element | null | undefined)[]
		| (() => readonly (Element | null | undefined)[]);
	/** Dismiss on scroll outside `surface` and on viewport resize. Defaults to `true`. */
	readonly dismissOnScroll?: boolean;
	/** Optional guard for programmatic scrolls triggered while focusing an anchor. */
	readonly ignoreScroll?: () => boolean;
	readonly onDismiss: (reason: FloatingDismissReason, event: Event) => void;
}

interface DismissEntry {
	readonly getContains: () => Element[];
	readonly getSurface: () => Element | null;
	readonly knownBitsLayers: ReadonlySet<unknown>;
	readonly dismiss: (reason: FloatingDismissReason, event: Event) => void;
}

const DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"]';
const CLIPPING_OVERFLOW = new Set(['hidden', 'clip', 'scroll', 'auto']);

const escapeStack: DismissEntry[] = [];

/**
 * Reads active bits-ui escape-layer keys from `globalThis.bitsEscapeLayers` so floating
 * surfaces share one topmost Escape order with bits-ui primitives (Combobox, Popover,
 * Tooltip, Sheet). Returns an empty set when the global is absent or its shape differs.
 */
function activeBitsEscapeLayers(): Set<unknown> {
	const layers = (globalThis as { bitsEscapeLayers?: unknown }).bitsEscapeLayers;
	if (!(layers instanceof Map)) return new Set();
	return new Set(layers.keys());
}

function isElement(value: FloatingAnchor | Element): value is Element {
	return 'getBoundingClientRect' in value && typeof value.getBoundingClientRect === 'function';
}

function isClippingOverflow(value: string | null | undefined): boolean {
	if (!value) return false;
	return value.split(/\s+/).some((token) => CLIPPING_OVERFLOW.has(token));
}

function eventInside(elements: readonly Element[], event: Event): boolean {
	const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
	const target = event.target instanceof Node ? event.target : null;
	for (const element of elements) {
		if (path.includes(element)) return true;
		if (target && element.contains(target)) return true;
	}
	return false;
}

function entryInsideDialog(entry: DismissEntry, dialog: Element): boolean {
	const surface = entry.getSurface();
	if (surface && dialog.contains(surface)) return true;
	for (const element of entry.getContains()) {
		if (dialog.contains(element)) return true;
	}
	return false;
}

function handleGlobalKeyDown(event: KeyboardEvent): void {
	if (event.key !== 'Escape' || escapeStack.length === 0) return;

	const targetDialog =
		event.target instanceof Element ? event.target.closest(DIALOG_SELECTOR) : null;

	let chosen: DismissEntry | undefined;
	if (targetDialog) {
		for (let i = escapeStack.length - 1; i >= 0; i -= 1) {
			const candidate = escapeStack[i]!;
			if (entryInsideDialog(candidate, targetDialog)) {
				chosen = candidate;
				break;
			}
		}
	} else {
		chosen = escapeStack[escapeStack.length - 1];
	}

	if (!chosen) return;
	for (const layer of activeBitsEscapeLayers()) {
		if (!chosen.knownBitsLayers.has(layer)) return;
	}
	event.preventDefault();
	event.stopPropagation();
	event.stopImmediatePropagation();
	chosen.dismiss('escape', event);
}

/**
 * Returns the enclosing dialog element so portaled surfaces stay inside modal pointer
 * and focus boundaries, or `undefined` to portal into `document.body`.
 */
export function floatingPortalTarget(anchor: Element | null | undefined): HTMLElement | undefined {
	return anchor?.closest<HTMLElement>(DIALOG_SELECTOR) ?? undefined;
}

/** Returns the initial hidden state before a floating surface is measured and placed. */
export function unplacedSurface(side: FloatingSide = 'top'): FloatingSurfacePosition {
	return { placed: false, left: 0, top: 0, side, avoidsAnchor: true };
}

/**
 * Measures a fixed-position floating surface, compensates for a transformed dialog
 * containing block, respects clipping portal bounds, and computes coordinates through
 * `placeFloatingSurface`.
 */
export function placeMeasuredSurface(
	options: FloatingSurfacePlacementOptions,
): FloatingSurfacePosition {
	const preferredSide = options.preferredSide ?? 'top';
	const edgePadding = options.edgePadding ?? 8;
	const { surface, anchor, portalTarget, gap, obstacles, containWithin } = options;

	if (!surface || !anchor) {
		return unplacedSurface(preferredSide);
	}

	const surfaceBox = surface.getBoundingClientRect();
	const anchorBox: FloatingAnchor = isElement(anchor)
		? (() => {
				const rect = anchor.getBoundingClientRect();
				return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
			})()
		: anchor;

	const vw = typeof window !== 'undefined' ? window.innerWidth : surfaceBox.right;
	const vh = typeof window !== 'undefined' ? window.innerHeight : surfaceBox.bottom;

	// Portaling into a transformed dialog shifts the fixed containing block off (0, 0).
	const appliedLeft = Number.parseFloat(surface.style.left) || 0;
	const appliedTop = Number.parseFloat(surface.style.top) || 0;
	const originX = portalTarget ? surfaceBox.left - appliedLeft : 0;
	const originY = portalTarget ? surfaceBox.top - appliedTop : 0;

	let bounds: FloatingRect = { x: 0, y: 0, width: vw, height: vh };
	if (portalTarget) {
		const portalBox = portalTarget.getBoundingClientRect();
		const portalStyle =
			typeof getComputedStyle === 'function' ? getComputedStyle(portalTarget) : null;
		const clips = Boolean(
			portalBox.width > 0 &&
				portalBox.height > 0 &&
				portalStyle &&
				(isClippingOverflow(portalStyle.overflow) ||
					isClippingOverflow(portalStyle.overflowX) ||
					isClippingOverflow(portalStyle.overflowY)),
		);
		if (clips) {
			const left = Math.max(0, portalBox.left);
			const top = Math.max(0, portalBox.top);
			const right = Math.min(vw, portalBox.right);
			const bottom = Math.min(vh, portalBox.bottom);
			if (right > left && bottom > top) {
				bounds = { x: left, y: top, width: right - left, height: bottom - top };
			}
		}
	}

	const surfaceSize = { width: surfaceBox.width, height: surfaceBox.height };
	let placement: FloatingPlacementResult | null = null;

	if (containWithin) {
		const containerBox = containWithin.getBoundingClientRect();
		const left = Math.max(bounds.x, containerBox.left);
		const right = Math.min(bounds.x + bounds.width, containerBox.right);
		const width = right - left;
		if (containerBox.width - 2 * edgePadding >= surfaceSize.width && width > 0) {
			const contained = placeFloatingSurface({
				anchor: anchorBox,
				surface: surfaceSize,
				bounds: { x: left, y: bounds.y, width, height: bounds.height },
				preferredSide,
				gap,
				edgePadding,
				obstacles,
			});
			if (contained.avoidsAnchor) placement = contained;
		}
	}

	if (!placement) {
		placement = placeFloatingSurface({
			anchor: anchorBox,
			surface: surfaceSize,
			bounds,
			preferredSide,
			gap,
			edgePadding,
			obstacles,
		});
	}

	return {
		placed: true,
		left: placement.x - originX,
		top: placement.y - originY,
		side: placement.side,
		avoidsAnchor: placement.avoidsAnchor,
	};
}

/**
 * Registers shared dismissal listeners for an open floating surface:
 * - Escape in capture closes only the topmost surface and stops propagation before enclosing dialogs.
 * - Outside pointer press in capture dismisses when the target is outside `contains`.
 * - Scroll outside `surface` and viewport resize dismiss when `dismissOnScroll` is enabled.
 */
export function watchFloatingDismissal(options: FloatingDismissalOptions): () => void {
	if (typeof window === 'undefined') return () => {};

	const dismissOnScroll = options.dismissOnScroll ?? true;
	let active = true;

	const getSurface = (): Element | null => {
		const raw = typeof options.surface === 'function' ? options.surface() : options.surface;
		return raw ?? null;
	};

	const getContains = (): Element[] => {
		if (options.contains !== undefined) {
			const raw = typeof options.contains === 'function' ? options.contains() : options.contains;
			return raw.filter((el): el is Element => el != null);
		}
		const surface = getSurface();
		return surface ? [surface] : [];
	};

	const entry: DismissEntry = {
		getContains,
		getSurface,
		knownBitsLayers: activeBitsEscapeLayers(),
		dismiss(reason, event) {
			if (!active) return;
			teardown();
			options.onDismiss(reason, event);
		},
	};

	function handlePointerDown(event: PointerEvent): void {
		if (!active) return;
		const elements = getContains();
		if (elements.length > 0 && eventInside(elements, event)) return;
		entry.dismiss('outside-press', event);
	}

	function handleScroll(event: Event): void {
		if (!active || options.ignoreScroll?.()) return;
		const surface = getSurface();
		if (surface && eventInside([surface], event)) return;
		entry.dismiss('scroll', event);
	}

	function handleResize(event: Event): void {
		if (!active) return;
		entry.dismiss('resize', event);
	}

	function teardown(): void {
		if (!active) return;
		active = false;
		const index = escapeStack.indexOf(entry);
		if (index !== -1) {
			escapeStack.splice(index, 1);
			if (escapeStack.length === 0) {
				window.removeEventListener('keydown', handleGlobalKeyDown, true);
			}
		}
		window.removeEventListener('pointerdown', handlePointerDown, true);
		if (dismissOnScroll) {
			window.removeEventListener('scroll', handleScroll, true);
			window.removeEventListener('resize', handleResize);
		}
	}

	escapeStack.push(entry);
	if (escapeStack.length === 1) {
		window.addEventListener('keydown', handleGlobalKeyDown, true);
	}
	window.addEventListener('pointerdown', handlePointerDown, true);
	if (dismissOnScroll) {
		window.addEventListener('scroll', handleScroll, true);
		window.addEventListener('resize', handleResize);
	}

	return teardown;
}
