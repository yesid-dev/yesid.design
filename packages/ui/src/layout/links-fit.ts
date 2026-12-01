// Takes header links out of the pill's row when the pill would not fit its header: the lowest
// priority tier first (3, then 2), and the whole links row only when priority 1 alone does not fit.
// A link taken out keeps its size (it is only taken out of the row), so the observer watches each
// link and the brand rather than the row or the pill, whose sizes this action changes.
// While the open menu folds the links away (`.nav-collapsed`, max-width 0) and while they grow back,
// the pill is not at its real width, so measuring waits for that transition to end.

import { observeSize } from '../internal/observe-size.js';

/** The smallest gap kept between the pill and each side of the header. */
const MIN_GAP = 4;
const OVERFLOW = 'data-links-overflow';
const DROPPED = 'data-links-dropped';
const WATCHED = '.nav-wordmark, [data-slot="product-brand"], .nav-links > [data-priority], .nav-network, .nav-pill-network > .nav-trailing';

export interface LinksFitParams {
	/** Keep the current state, for example while the open menu collapses the links. */
	paused: boolean;
	/** Changing links measures again and watches any new link. */
	links?: unknown;
}

function takeOut(element: HTMLElement, out: boolean): void {
	const position = out ? 'absolute' : '';
	const visibility = out ? 'hidden' : '';
	const pointerEvents = out ? 'none' : '';
	if (element.style.position !== position) element.style.position = position;
	if (element.style.visibility !== visibility) element.style.visibility = visibility;
	if (element.style.pointerEvents !== pointerEvents) element.style.pointerEvents = pointerEvents;
}

function measureWidth(element: HTMLElement): number {
	return element.getBoundingClientRect().width || element.offsetWidth;
}

export function linksFit(pill: HTMLElement, params: LinksFitParams) {
	let paused = params.paused;
	let destroyed = false;
	let lastNonLinksWidth = 0;
	const document = pill.ownerDocument;
	const root = pill.closest<HTMLElement>('[data-slot="site-header"]') ?? pill.parentElement!;
	const parts = () => [...pill.querySelectorAll<HTMLElement>('.nav-links-part')];
	const items = () => [...pill.querySelectorAll<HTMLElement>('.nav-links > [data-priority]')];
	const stops = new Map<Element, () => void>();

	function syncWatched(): void {
		const next = new Set<Element>([root, ...pill.querySelectorAll<HTMLElement>(WATCHED)]);
		for (const [element, stop] of stops) {
			if (!next.has(element)) {
				stop();
				stops.delete(element);
			}
		}
		for (const element of next) {
			if (!stops.has(element)) {
				stops.set(element, observeSize(element, measure));
			}
		}
	}

	function contentWidth(): number {
		const style = getComputedStyle(root);
		return root.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
	}

	// True while a folding part is collapsed or still animating its max-width back.
	function folding(): boolean {
		return [...pill.querySelectorAll<HTMLElement>('.nav-collapsible')].some((part) =>
			part.classList.contains('nav-collapsed')
			|| (part.getAnimations?.() ?? []).some((animation) =>
				animation.playState === 'running'
				&& (animation as CSSTransition).transitionProperty === 'max-width'));
	}

	function measure(): void {
		if (destroyed || paused || folding()) return;
		syncWatched();

		// Batch all DOM reads before any writes so resize observation never triggers read-write-read reflows.
		const maxWidth = contentWidth() - 2 * MIN_GAP;
		const allParts = parts();
		const allItems = items();
		const row = pill.querySelector<HTMLElement>('.nav-links');
		const gap = row ? parseFloat(getComputedStyle(row).columnGap) || 0 : 0;
		const pillWidth = pill.getBoundingClientRect().width;
		const wasOverflow = pill.hasAttribute(OVERFLOW);

		// Links hidden by static container-query tiers (`display: none`) have zero width.
		// Links previously taken out via `position: absolute` keep their real layout width.
		const widths = new Map<HTMLElement, number>();
		const visible: HTMLElement[] = [];
		const currentlyInRow: HTMLElement[] = [];
		for (const item of allItems) {
			const width = measureWidth(item);
			if (width <= 0) continue;
			widths.set(item, width);
			visible.push(item);
			if (!wasOverflow && !item.hasAttribute(DROPPED)) {
				currentlyInRow.push(item);
			}
		}

		const rowWidthOf = (subset: readonly HTMLElement[]): number => {
			if (!subset.length) return 0;
			let total = 0;
			for (const item of subset) total += widths.get(item)!;
			return total + (subset.length - 1) * gap;
		};

		let baseWithDivider: number;
		if (!wasOverflow) {
			baseWithDivider = pillWidth - rowWidthOf(currentlyInRow);
			lastNonLinksWidth = baseWithDivider;
		} else {
			let dividerWidth = 0;
			for (const part of allParts) {
				if (part === row) continue;
				const style = getComputedStyle(part);
				if (style.display === 'none') continue;
				dividerWidth += measureWidth(part) + (parseFloat(style.marginLeft) || 0) + (parseFloat(style.marginRight) || 0);
			}
			baseWithDivider = dividerWidth > 0 ? pillWidth + dividerWidth : Math.max(pillWidth, lastNonLinksWidth);
		}

		let kept = visible;
		const dropped = new Set<HTMLElement>();
		if (baseWithDivider + rowWidthOf(kept) > maxWidth) {
			for (const priority of ['3', '2']) {
				const tier = kept.filter((item) => item.dataset.priority === priority);
				if (!tier.length) continue;
				for (const item of tier) dropped.add(item);
				kept = kept.filter((item) => item.dataset.priority !== priority);
				if (!kept.length || baseWithDivider + rowWidthOf(kept) <= maxWidth) break;
			}
		}

		const overflow = visible.length > 0
			? (!kept.length || baseWithDivider + rowWidthOf(kept) > maxWidth)
			: baseWithDivider > maxWidth;

		// Single write pass applying only changed attributes and inline styles.
		if (overflow !== wasOverflow) {
			pill.toggleAttribute(OVERFLOW, overflow);
		}
		for (const part of allParts) takeOut(part, overflow);
		for (const item of allItems) {
			const shouldDrop = dropped.has(item);
			takeOut(item, shouldDrop);
			if (item.hasAttribute(DROPPED) !== shouldDrop) {
				item.toggleAttribute(DROPPED, shouldDrop);
			}
		}
	}

	// The first notification for the header measures once the pill is laid out.
	syncWatched();
	void document.fonts?.ready.then(measure);

	// The links grow back after the menu closes; measure the expanded pill once they have.
	function settled(event: TransitionEvent): void {
		if (event.propertyName !== 'max-width') return;
		if (!(event.target instanceof HTMLElement) || !event.target.classList.contains('nav-collapsible')) return;
		measure();
	}
	pill.addEventListener('transitionend', settled);
	pill.addEventListener('transitioncancel', settled);
	let frame = 0;

	return {
		update(next: LinksFitParams) {
			paused = next.paused;
			measure();
			// Without a transition (reduced motion), the parts are full width by the next frame.
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(measure);
		},
		destroy() {
			destroyed = true;
			for (const stop of stops.values()) stop();
			stops.clear();
			cancelAnimationFrame(frame);
			pill.removeEventListener('transitionend', settled);
			pill.removeEventListener('transitioncancel', settled);
		},
	};
}
