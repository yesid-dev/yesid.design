import { afterEach, expect, it, vi } from 'vitest';
import { scrollFrame } from './frame.js';
import { observeScrollReveal } from './reveal.js';

afterEach(() => vi.unstubAllGlobals());

it('follows the newest crossing when one callback reports several', () => {
	let report!: (crossings: boolean[]) => void;
	vi.stubGlobal('IntersectionObserver', class {
		constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit) {
			expect(options.rootMargin).toBe('50% 0px 50% 0px');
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

it('writes only after every effect on the page has read, whichever scrolled first', async () => {
	const log: string[] = [];
	const stopReveal = observeScrollReveal({
		target: document.createElement('div'),
		scroller: document,
		onUpdate() {
			log.push('reveal read');
			return () => log.push('reveal write');
		},
	});
	const stopOther = scrollFrame(window, { read: () => log.push('other read'), write: () => log.push('other write') });
	expect(log).toEqual(['reveal read', 'reveal write']);
	log.length = 0;
	document.dispatchEvent(new Event('scroll', { bubbles: true }));
	await new Promise((done) => setTimeout(done, 40));
	expect(log).toEqual(['reveal read', 'other read', 'reveal write', 'other write']);
	stopReveal();
	stopOther();
});
