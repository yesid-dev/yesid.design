import { afterEach, expect, it, vi } from 'vitest';
import { observeScrollReveal } from './scroll-reveal.js';

afterEach(() => vi.unstubAllGlobals());

it('follows the newest crossing when one callback reports several', () => {
	let report!: (crossings: boolean[]) => void;
	vi.stubGlobal('IntersectionObserver', class {
		constructor(callback: IntersectionObserverCallback) {
			report = (crossings) => callback(
				crossings.map((isIntersecting) => ({ isIntersecting }) as IntersectionObserverEntry),
				this as unknown as IntersectionObserver,
			);
		}
		observe() {}
		disconnect() {}
	});
	const near: boolean[] = [];
	const onUpdate = vi.fn();
	const stop = observeScrollReveal({ target: document.createElement('div'), root: undefined, onUpdate, onProximity: (value) => near.push(value) });
	report([false]);
	onUpdate.mockClear();
	report([false, true]);
	expect(near).toEqual([false, true]);
	expect(onUpdate).toHaveBeenCalledTimes(1);
	stop();
});
