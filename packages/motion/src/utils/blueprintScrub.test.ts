import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isPrefersReducedMotion } from '../stores/reducedMotion.js';
import { isViewportAtMost } from './device.js';
import { blueprintScrub } from './blueprintScrub.js';

vi.mock('../stores/reducedMotion.js', () => ({ isPrefersReducedMotion: vi.fn(() => false) }));
vi.mock('./device.js', () => ({ isViewportAtMost: vi.fn(() => false) }));

function buildBand() {
	const scroller = document.createElement('div');
	const band = document.createElement('div');
	const trigger = document.createElement('div');
	band.innerHTML = '<div class="blueprint-bg"><svg><path /></svg></div><button><svg><path /></svg></button>';
	const [artPath, iconPath] = [...band.querySelectorAll<SVGPathElement>('path')] as [SVGPathElement, SVGPathElement];
	for (const path of [artPath, iconPath]) path.getTotalLength = () => 200;
	let top = 100;
	let height = 500;
	trigger.getBoundingClientRect = () => new DOMRect(0, top, 320, height);
	band.getBoundingClientRect = () => new DOMRect(0, 700, 320, 500);
	scroller.append(band, trigger);
	document.body.append(scroller);
	return { band, trigger, artPath, iconPath, scroller, setTop: (value: number) => { top = value; }, setHeight: (value: number) => { height = value; } };
}
function drawnFraction(path: SVGPathElement) {
	const total = parseFloat(path.style.strokeDasharray);
	return 1 - parseFloat(path.style.strokeDashoffset) / total;
}
let cleanup: (() => void) | undefined;
beforeEach(() => {
	vi.mocked(isPrefersReducedMotion).mockReturnValue(false);
	vi.mocked(isViewportAtMost).mockReturnValue(false);
	vi.stubGlobal('innerHeight', 1000);
});
afterEach(() => {
	cleanup?.();
	cleanup = undefined;
	vi.unstubAllGlobals();
	document.body.replaceChildren();
});

describe('blueprintScrub', () => {
	it('draws the initial trigger progress on art and leaves button icons untouched', () => {
		const { band, trigger, artPath, iconPath } = buildBand();
		cleanup = blueprintScrub(band, trigger);
		expect(cleanup).toBeTypeOf('function');
		expect(drawnFraction(artPath)).toBeCloseTo(0.6, 2);
		expect(iconPath.style.strokeDasharray).toBe('');
	});

	it('uses the trigger geometry instead of the band geometry', () => {
		const { band, trigger, artPath } = buildBand();
		cleanup = blueprintScrub(band, trigger);
		expect(drawnFraction(artPath)).toBeCloseTo(0.6, 2);
		expect(drawnFraction(artPath)).not.toBeCloseTo(0.2, 2);
	});

	it('captures a non-bubbling inner scroll and advances on the next frame', async () => {
		const { band, trigger, artPath, scroller, setTop } = buildBand();
		cleanup = blueprintScrub(band, trigger);
		setTop(-200);
		scroller.dispatchEvent(new Event('scroll', { bubbles: false }));
		await new Promise((r) => setTimeout(r, 30));
		expect(drawnFraction(artPath)).toBeCloseTo(0.8, 2);
	});

	it('redraws when the trigger resizes', async () => {
		let resized!: (entries: Array<{ target: Element }>) => void;
		const observe = vi.fn();
		const unobserve = vi.fn();
		vi.stubGlobal('ResizeObserver', class {
			constructor(callback: typeof resized) { resized = callback; }
			observe = observe;
			unobserve = unobserve;
		});
		const { band, trigger, artPath, setHeight } = buildBand();
		cleanup = blueprintScrub(band, trigger);
		expect(observe).toHaveBeenCalledWith(trigger);
		setHeight(1000);
		resized([{ target: trigger }]);
		await new Promise((r) => setTimeout(r, 30));
		expect(drawnFraction(artPath)).toBeCloseTo((innerHeight - 100) / (innerHeight + 1000), 2);
		cleanup?.();
		cleanup = undefined;
		expect(unobserve).toHaveBeenCalledWith(trigger);
	});

	it('stops reading layout while the trigger is far off screen and catches up on return', async () => {
		let intersect!: (entries: Array<{ isIntersecting: boolean }>) => void;
		const observe = vi.fn();
		vi.stubGlobal('IntersectionObserver', class {
			constructor(callback: typeof intersect) {
				intersect = callback;
			}
			observe = observe;
			disconnect = vi.fn();
		});
		const { band, trigger, artPath, scroller, setTop } = buildBand();
		cleanup = blueprintScrub(band, trigger);
		expect(observe).toHaveBeenCalledWith(trigger);
		const measure = vi.spyOn(trigger, 'getBoundingClientRect');

		intersect([{ isIntersecting: false }]);
		setTop(-200);
		scroller.dispatchEvent(new Event('scroll'));
		await new Promise((r) => setTimeout(r, 30));
		expect(measure).not.toHaveBeenCalled();
		expect(drawnFraction(artPath)).toBeCloseTo(0.6, 2);

		intersect([{ isIntersecting: true }]);
		expect(drawnFraction(artPath)).toBeCloseTo(0.8, 2);
	});

	it('completes the drawing when reduced motion turns on', () => {
		let changed!: () => void;
		const query = { matches: false, addEventListener: (_type: string, listener: () => void) => { changed = listener; }, removeEventListener: vi.fn() };
		vi.stubGlobal('matchMedia', () => query);
		const { band, trigger, artPath } = buildBand();
		cleanup = blueprintScrub(band, trigger);
		expect(drawnFraction(artPath)).toBeCloseTo(0.6, 2);
		query.matches = true;
		changed();
		expect(drawnFraction(artPath)).toBe(1);
	});

	it('leaves art untouched under reduced motion', () => {
		vi.mocked(isPrefersReducedMotion).mockReturnValue(true);
		const { band, trigger, artPath } = buildBand();
		cleanup = blueprintScrub(band, trigger);
		expect(cleanup).toBeUndefined();
		expect(artPath.style.strokeDasharray).toBe('');
	});

	it('leaves art untouched at narrow viewport widths', () => {
		vi.mocked(isViewportAtMost).mockReturnValue(true);
		const { band, trigger, artPath } = buildBand();
		cleanup = blueprintScrub(band, trigger);
		expect(cleanup).toBeUndefined();
		expect(artPath.style.strokeDasharray).toBe('');
	});

	it('stops updating after cleanup', async () => {
		const { band, trigger, artPath, scroller, setTop } = buildBand();
		cleanup = blueprintScrub(band, trigger);
		expect(cleanup).toBeTypeOf('function');
		cleanup?.();
		cleanup = undefined;
		setTop(-200);
		scroller.dispatchEvent(new Event('scroll'));
		await new Promise((r) => setTimeout(r, 30));
		expect(drawnFraction(artPath)).toBeCloseTo(0.6, 2);
	});
});
