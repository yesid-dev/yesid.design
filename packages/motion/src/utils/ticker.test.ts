import { beforeEach, describe, expect, it, vi } from 'vitest';

type TickerModule = typeof import('./ticker.js');
type GsapModule = typeof import('gsap');

describe('motion/utils/ticker', () => {
	let internalCallback: Parameters<GsapModule['gsap']['ticker']['add']>[0] | null = null;
	let gsap: GsapModule['gsap'];
	let ticker: TickerModule;

	beforeEach(async () => {
		internalCallback = null;
		vi.restoreAllMocks();
		vi.clearAllMocks();
		vi.resetModules();
		({ gsap } = await import('gsap'));
		vi.spyOn(gsap.ticker, 'add').mockImplementation((callback) => {
			internalCallback = callback;
			return callback;
		});
		vi.spyOn(gsap.ticker, 'remove').mockImplementation((callback) => {
			if (internalCallback === callback) internalCallback = null;
		});
		ticker = await import('./ticker.js');
	});

	it('registers one GSAP ticker callback for many subscribers', () => {
		for (let index = 0; index < 10; index += 1) {
			ticker.subscribe(`many-${index}`, vi.fn());
		}

		expect(gsap.ticker.add).toHaveBeenCalledTimes(1);
	});

	it('fans every frame out to all subscribers', () => {
		const first = vi.fn();
		const second = vi.fn();
		ticker.subscribe('first', first);
		ticker.subscribe('second', second);

		internalCallback?.(1, 16.67, 1, 16.67);

		expect(first).toHaveBeenCalledWith(1, 16.67);
		expect(second).toHaveBeenCalledWith(1, 16.67);
	});

	it('replaces a duplicate id with the latest callback', () => {
		const first = vi.fn();
		const replacement = vi.fn();
		ticker.subscribe('same', first);
		ticker.subscribe('same', replacement);

		internalCallback?.(2, 16.67, 2, 16.67);

		expect(first).not.toHaveBeenCalled();
		expect(replacement).toHaveBeenCalledWith(2, 16.67);
	});

	it('supports explicit unsubscribe', () => {
		const callback = vi.fn();
		ticker.subscribe('explicit', callback);

		ticker.unsubscribe('explicit');
		internalCallback?.(3, 16.67, 3, 16.67);

		expect(callback).not.toHaveBeenCalled();
	});

	it('returns a disposer that unsubscribes the id', () => {
		const callback = vi.fn();
		const dispose = ticker.subscribe('disposed', callback);

		dispose();
		internalCallback?.(3, 16.67, 3, 16.67);

		expect(callback).not.toHaveBeenCalled();
	});

	it('does not let an old disposer remove a same-id replacement', () => {
		const first = vi.fn();
		const replacement = vi.fn();
		const disposeFirst = ticker.subscribe('replaceable', first);
		ticker.subscribe('replaceable', replacement);

		disposeFirst();
		internalCallback?.(4, 16.67, 4, 16.67);

		expect(first).not.toHaveBeenCalled();
		expect(replacement).toHaveBeenCalledWith(4, 16.67);
	});

	it('does not let an old disposer remove a registration created after explicit unsubscribe', () => {
		const first = vi.fn();
		const replacement = vi.fn();
		const disposeFirst = ticker.subscribe('reused', first);
		ticker.unsubscribe('reused');
		ticker.subscribe('reused', replacement);

		disposeFirst();
		internalCallback?.(5, 16.67, 5, 16.67);

		expect(replacement).toHaveBeenCalledWith(5, 16.67);
	});

	it('binds a disposer to registration identity when the callback object is reused', () => {
		const callback = vi.fn();
		const disposeFirst = ticker.subscribe('same-callback', callback);
		ticker.subscribe('same-callback', callback);

		disposeFirst();
		internalCallback?.(6, 16.67, 6, 16.67);

		expect(callback).toHaveBeenCalledOnce();
		expect(callback).toHaveBeenCalledWith(6, 16.67);
	});

	it('removes the GSAP ticker callback when the last subscriber leaves and re-registers on next subscribe', () => {
		const first = vi.fn();
		const second = vi.fn();
		const disposeFirst = ticker.subscribe('a', first);
		ticker.subscribe('b', second);
		const registeredCallback = internalCallback;

		disposeFirst();
		expect(gsap.ticker.remove).not.toHaveBeenCalled();

		ticker.unsubscribe('b');
		expect(gsap.ticker.remove).toHaveBeenCalledTimes(1);
		expect(gsap.ticker.remove).toHaveBeenCalledWith(registeredCallback);
		expect(internalCallback).toBeNull();

		const third = vi.fn();
		const disposeThird = ticker.subscribe('c', third);
		expect(gsap.ticker.add).toHaveBeenCalledTimes(2);
		internalCallback?.(7, 16.67, 7, 16.67);
		expect(third).toHaveBeenCalledWith(7, 16.67);

		const secondRegistered = internalCallback;
		disposeThird();
		expect(gsap.ticker.remove).toHaveBeenCalledTimes(2);
		expect(gsap.ticker.remove).toHaveBeenLastCalledWith(secondRegistered);
	});
});
