import { isPrefersReducedMotion } from '../stores/reducedMotion.js';
import { isViewportAtMost } from './device.js';

/**
 * Draws the blueprint art in `band` (`.blueprint-bg svg path`) as `trigger` scrolls through the
 * viewport: nothing while it is below the fold, everything once it has left the top. Redraws when
 * `trigger` resizes, so content rendered after mount can't leave a stale first draw. Fits
 * `ListingFrame`'s `onHeaderMount={blueprintScrub}`, which passes the header and the frame.
 * Scrolls of any inner scroller count, once per frame and only while `trigger` is within a quarter
 * viewport of the screen. Off under reduced motion and at 1023px and below, where the art stays
 * fully drawn. Returns the cleanup.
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
	function apply(): void {
		const rect = trigger.getBoundingClientRect();
		const total = window.innerHeight + rect.height;
		const progress = total <= 0 ? 1 : Math.min(1, Math.max(0, (window.innerHeight - rect.top) / total));
		const settled = progress === 0 || progress === 1;
		if (progress === lastProgress || (!settled && Math.abs(progress - lastProgress) <= 0.002)) return;
		lastProgress = progress;
		paths.forEach((path, i) => {
			const length = lengths[i] ?? 0;
			if (length > 0) path.style.strokeDashoffset = `${length * (1 - progress)}px`;
		});
	}

	// Until IntersectionObserver reports otherwise the trigger counts as near, so environments where
	// it never fires keep scrubbing.
	let near = true;
	const visibility =
		typeof IntersectionObserver === 'undefined'
			? undefined
			: new IntersectionObserver(
					(entries) => {
						const visible = entries[entries.length - 1]?.isIntersecting ?? true;
						const woke = visible && !near;
						near = visible;
						if (woke) apply();
					},
					{ rootMargin: '25% 0px 25% 0px' },
				);
	visibility?.observe(trigger);

	let frame = 0;
	function onScroll(): void {
		if (frame || !near) return;
		frame = requestAnimationFrame(() => {
			frame = 0;
			apply();
		});
	}

	const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(onScroll);
	resize?.observe(trigger);
	apply();
	document.addEventListener('scroll', onScroll, { capture: true, passive: true });
	window.addEventListener('resize', onScroll, { passive: true });

	return () => {
		document.removeEventListener('scroll', onScroll, { capture: true });
		window.removeEventListener('resize', onScroll);
		resize?.disconnect();
		visibility?.disconnect();
		if (frame) cancelAnimationFrame(frame);
	};
}
