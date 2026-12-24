import { isPrefersReducedMotion } from '../stores/reducedMotion.js';
import { isViewportAtMost } from './device.js';
import { observeScrollReveal } from './scroll/index.js';

/**
 * Draws the blueprint art in `band` (`.blueprint-bg svg path`) as `trigger` scrolls through the
 * viewport: nothing while it is below the fold, everything once it has left the top. Redraws when
 * `trigger` or the page resizes, so content rendered after mount can't leave a stale first draw. Fits
 * `ListingFrame`'s `onHeaderMount={blueprintScrub}`, which passes the header and the frame.
 * Scrolls of any inner scroller count, once per frame and only while `trigger` is within half a
 * viewport of the screen. Off under reduced motion and at 1023px and below, where the art stays
 * fully drawn; turning reduced motion on completes the drawing. Returns the cleanup.
 */
export function blueprintScrub(band: HTMLElement, trigger: HTMLElement = band): (() => void) | undefined {
	if (typeof window === 'undefined') return undefined;
	if (isPrefersReducedMotion() || isViewportAtMost(1023)) return undefined;

	const paths = Array.from(band.querySelectorAll<SVGPathElement>('.blueprint-bg svg path'));
	const lengths = paths.map((path) => {
		try {
			return path.getTotalLength();
		} catch {
			return 0;
		}
	});
	if (!lengths.some((length) => length > 0)) return undefined;

	// One dash as long as the path; the scrub only slides it along by its offset.
	paths.forEach((path, i) => {
		const length = lengths[i] ?? 0;
		if (length > 0) path.style.strokeDasharray = `${length}px`;
	});

	let lastProgress = NaN;
	return observeScrollReveal({
		target: trigger,
		scroller: document,
		sizeTargets: [trigger],
		onUpdate(reducedMotion) {
			const rect = trigger.getBoundingClientRect();
			const total = window.innerHeight + rect.height;
			const progress = reducedMotion || total <= 0 ? 1 : Math.min(1, Math.max(0, (window.innerHeight - rect.top) / total));
			const settled = progress === 0 || progress === 1;
			if (progress === lastProgress || (!settled && Math.abs(progress - lastProgress) <= 0.002)) return;
			lastProgress = progress;
			return () => paths.forEach((path, i) => {
				const length = lengths[i] ?? 0;
				if (length > 0) path.style.strokeDashoffset = `${length * (1 - progress)}px`;
			});
		},
	});
}
