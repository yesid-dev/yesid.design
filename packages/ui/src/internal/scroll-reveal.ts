import { observeSize } from './observe-size.js';

export interface ScrollRevealOptions {
	/** Element observed by IntersectionObserver to skip off-screen scroll reads. */
	readonly target: Element;
	/** Optional nested scroll container; omit to track the window viewport. */
	readonly root?: Element;
	/** Additional elements whose size changes should re-run `onUpdate`. */
	readonly sizeTargets?: readonly Element[];
	/** Whether to also track `window.visualViewport` scroll and resize when tracking the window. */
	readonly trackVisualViewport?: boolean;
	/** Called whenever reveal progress should be recomputed. */
	readonly onUpdate: (reducedMotion: boolean) => void;
}

/**
 * Observes viewport scroll, resize, proximity (`IntersectionObserver`), element sizes via the
 * shared `observeSize` observer, and `prefers-reduced-motion` for a scroll-driven reveal element.
 */
export function observeScrollReveal(options: ScrollRevealOptions): () => void {
	const { target, root, sizeTargets = [], trackVisualViewport = false, onUpdate } = options;
	const viewport = root ?? window;
	const visualViewport = !root && trackVisualViewport ? window.visualViewport : null;
	const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
	// Default to active until IntersectionObserver confirms the target is far off screen,
	// preserving deterministic synchronous updates in environments where IO never fires.
	let nearViewport = true;
	const update = () => onUpdate(motion.matches);
	const onScroll = () => {
		if (nearViewport) update();
	};
	const visibility =
		typeof IntersectionObserver !== 'undefined'
			? new IntersectionObserver(
					(entries) => {
						const visible = entries[0]?.isIntersecting ?? true;
						const woke = !nearViewport && visible;
						nearViewport = visible;
						if (woke) update();
					},
					{ root: root ?? null, rootMargin: '50% 0px 50% 0px' },
				)
			: undefined;
	visibility?.observe(target);
	update();
	motion.addEventListener('change', update);
	viewport.addEventListener('scroll', onScroll, { passive: true });
	if (!root) window.addEventListener('resize', update);
	visualViewport?.addEventListener('resize', update);
	visualViewport?.addEventListener('scroll', onScroll, { passive: true });
	const stopSizes = [
		observeSize(root ?? document.documentElement, update),
		...sizeTargets.map((element) => observeSize(element, update)),
	];
	return () => {
		visibility?.disconnect();
		motion.removeEventListener('change', update);
		viewport.removeEventListener('scroll', onScroll);
		if (!root) window.removeEventListener('resize', update);
		visualViewport?.removeEventListener('resize', update);
		visualViewport?.removeEventListener('scroll', onScroll);
		for (const stop of stopSizes) stop();
	};
}
