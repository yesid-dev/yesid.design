import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachScrollEdges } from './scroll-edges.js';

afterEach(() => {
	vi.unstubAllGlobals();
	document.body.innerHTML = '';
});

describe('attachScrollEdges', () => {
	it('skips redundant onUpdate notifications when scroll edge flags do not change', () => {
		let fireResize: (() => void) | undefined;
		vi.stubGlobal(
			'ResizeObserver',
			class {
				readonly targets = new Set<Element>();
				constructor(cb: (entries: { target: Element }[]) => void) {
					fireResize = () => cb([...this.targets].map((target) => ({ target })));
				}
				observe(target: Element) { this.targets.add(target); }
				unobserve(target: Element) { this.targets.delete(target); }
				disconnect() {}
			},
		);

		const el = document.createElement('div');
		document.body.append(el);
		let scrollLeft = 0;
		Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => 300 });
		Object.defineProperty(el, 'scrollWidth', { configurable: true, get: () => 600 });
		Object.defineProperty(el, 'scrollLeft', {
			configurable: true,
			get: () => scrollLeft,
			set: (value: number) => { scrollLeft = value; },
		});

		const onUpdate = vi.fn();
		const controller = attachScrollEdges(el, { initialScroll: 'start', onUpdate });
		fireResize?.();
		expect(onUpdate).toHaveBeenCalledTimes(1);
		expect(onUpdate).toHaveBeenLastCalledWith({ scrollable: true, start: false, end: true });

		// Scrolling into the middle flips start to true (1 update).
		scrollLeft = 50;
		controller.onScroll();
		expect(onUpdate).toHaveBeenCalledTimes(2);
		expect(onUpdate).toHaveBeenLastCalledWith({ scrollable: true, start: true, end: true });

		// Pixel-by-pixel scrolling while still in the middle must not re-fire onUpdate.
		for (const next of [51, 52, 120, 200, 298]) {
			scrollLeft = next;
			controller.onScroll();
		}
		expect(onUpdate).toHaveBeenCalledTimes(2);

		// Reaching the inline end flips end to false (1 update).
		scrollLeft = 300;
		controller.onScroll();
		expect(onUpdate).toHaveBeenCalledTimes(3);
		expect(onUpdate).toHaveBeenLastCalledWith({ scrollable: true, start: true, end: false });

		controller.destroy();
	});
});
