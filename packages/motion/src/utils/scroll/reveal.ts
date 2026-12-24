import { observeSize } from './size.js';
import { cancelFrame, requestFrame, scrollFrame, type ScrollSource } from './frame.js';

export interface ScrollRevealOptions {
	/** Element observed by IntersectionObserver to skip off-screen scroll reads. */
	readonly target: Element;
	/** Optional nested scroll container; omit to track the window viewport. */
	readonly root?: Element;
	/** What to follow for scrolling. Defaults to `root`, else the window; `document` follows any scroller. */
	readonly scroller?: ScrollSource;
	/** Additional elements whose size changes should re-run `onUpdate`. */
	readonly sizeTargets?: readonly Element[];
	/** Whether to also track `window.visualViewport` scroll and resize when tracking the window. */
	readonly trackVisualViewport?: boolean;
	/**
	 * Called whenever reveal progress should be recomputed. Read layout here, and return any style
	 * writes: they run after every other effect on the page has read its layout for the frame.
	 */
	readonly onUpdate: (reducedMotion: boolean) => void | (() => void);
	/**
	 * Called when IntersectionObserver reports the target entering or leaving its proximity margin,
	 * or once with `true` where IntersectionObserver is unavailable.
	 */
	readonly onProximity?: (near: boolean) => void;
}

/**
 * Observes viewport scroll, resize, proximity (`IntersectionObserver`), element sizes via the
 * shared `observeSize` observer, and `prefers-reduced-motion` for a scroll-driven reveal element.
 * Scrolling and viewport resizes recompute once per animation frame through the shared `scrollFrame`
 * scheduler; the first update, reduced-motion changes and re-entry into proximity recompute at once.
 */
export function observeScrollReveal(options: ScrollRevealOptions): () => void {
	const { target, root, scroller = root ?? window, sizeTargets = [], trackVisualViewport = false, onUpdate, onProximity } = options;
	const visualViewport = !root && trackVisualViewport ? window.visualViewport : null;
	const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
	// Default to active until IntersectionObserver confirms the target is far off screen,
	// preserving deterministic synchronous updates in environments where IO never fires.
	let nearViewport = true;
	const update = () => onUpdate(motion.matches)?.();
	const frameTask = (needed: () => boolean) => {
		let write: void | (() => void);
		return {
			read() {
				write = needed() ? onUpdate(motion.matches) : undefined;
			},
			write() {
				write?.();
			},
		};
	};
	const scrolled = frameTask(() => nearViewport);
	const resized = frameTask(() => true);
	const onResize = () => requestFrame(resized);
	const visibility =
		typeof IntersectionObserver !== 'undefined'
			? new IntersectionObserver(
					(entries) => {
						// One callback can carry several crossings, oldest first; only the newest is current.
						const visible = entries[entries.length - 1]?.isIntersecting ?? true;
						const woke = !nearViewport && visible;
						nearViewport = visible;
						onProximity?.(visible);
						if (woke) update();
					},
					{ root: root ?? null, rootMargin: '50% 0px 50% 0px' },
				)
			: undefined;
	visibility?.observe(target);
	if (!visibility) onProximity?.(true);
	update();
	motion.addEventListener('change', update);
	if (!root) window.addEventListener('resize', onResize);
	visualViewport?.addEventListener('resize', onResize);
	const stopScrolls = [scrollFrame(scroller, scrolled)];
	if (visualViewport) stopScrolls.push(scrollFrame(visualViewport, scrolled));
	const stopSizes = [
		observeSize(root ?? document.documentElement, update),
		...sizeTargets.map((element) => observeSize(element, update)),
	];
	return () => {
		visibility?.disconnect();
		motion.removeEventListener('change', update);
		if (!root) window.removeEventListener('resize', onResize);
		visualViewport?.removeEventListener('resize', onResize);
		cancelFrame(resized);
		for (const stop of [...stopScrolls, ...stopSizes]) stop();
	};
}
