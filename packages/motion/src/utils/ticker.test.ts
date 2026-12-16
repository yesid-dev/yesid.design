import { beforeEach, describe, expect, it, vi } from 'vitest';

type TickerModule = typeof import('./ticker.js');

describe('motion/utils/ticker', () => {
	let frames: Map<number, FrameRequestCallback>;
	let nextId: number;
	let ticker: TickerModule;
	const requestFrame = vi.fn((callback: FrameRequestCallback) => {
		const id = nextId++;
		frames.set(id, callback);
		return id;
	});
	const cancelFrame = vi.fn((id: number) => {
		frames.delete(id);
	});
	/** Runs the pending frames at `timestamp` ms. */
	const runFrame = (timestamp: number) => {
		const pending = [...frames.values()];
		frames.clear();
		for (const callback of pending) callback(timestamp);
	};

	beforeEach(async () => {
		frames = new Map();
		nextId = 1;
		requestFrame.mockClear();
		cancelFrame.mockClear();
		vi.stubGlobal('requestAnimationFrame', requestFrame);
		vi.stubGlobal('cancelAnimationFrame', cancelFrame);
		vi.resetModules();
		ticker = await import('./ticker.js');
		return () => vi.unstubAllGlobals();
	});

	it('runs one animation frame loop for many subscribers', () => {
		for (let index = 0; index < 10; index += 1) {
			ticker.subscribe(`many-${index}`, vi.fn());
		}

		expect(requestFrame).toHaveBeenCalledTimes(1);
		expect(frames.size).toBe(1);
	});

	it('fans every frame out to all subscribers with elapsed seconds and delta milliseconds', () => {
		const first = vi.fn();
		const second = vi.fn();
		ticker.subscribe('first', first);
		ticker.subscribe('second', second);

		runFrame(1000);
		runFrame(1016);
		runFrame(1032);

		expect(first.mock.calls).toEqual([[0, 0], [0.016, 16], [0.032, 16]]);
		expect(second.mock.calls).toEqual(first.mock.calls);
	});

	it('counts a long gap between frames as one smooth frame', () => {
		const callback = vi.fn();
		ticker.subscribe('lag', callback);

		runFrame(0);
		runFrame(5000);

		expect(callback).toHaveBeenLastCalledWith(0.033, 33);
	});

	it('replaces a duplicate id with the latest callback', () => {
		const first = vi.fn();
		const replacement = vi.fn();
		ticker.subscribe('same', first);
		ticker.subscribe('same', replacement);

		runFrame(16);

		expect(first).not.toHaveBeenCalled();
		expect(replacement).toHaveBeenCalledOnce();
	});

	it('supports explicit unsubscribe', () => {
		const callback = vi.fn();
		ticker.subscribe('explicit', callback);

		ticker.unsubscribe('explicit');
		runFrame(16);

		expect(callback).not.toHaveBeenCalled();
	});

	it('returns a disposer that unsubscribes the id', () => {
		const callback = vi.fn();
		const dispose = ticker.subscribe('disposed', callback);

		dispose();
		runFrame(16);

		expect(callback).not.toHaveBeenCalled();
	});

	it('does not let an old disposer remove a same-id replacement', () => {
		const first = vi.fn();
		const replacement = vi.fn();
		const disposeFirst = ticker.subscribe('replaceable', first);
		ticker.subscribe('replaceable', replacement);

		disposeFirst();
		runFrame(16);

		expect(first).not.toHaveBeenCalled();
		expect(replacement).toHaveBeenCalledOnce();
	});

	it('does not let an old disposer remove a registration created after explicit unsubscribe', () => {
		const first = vi.fn();
		const replacement = vi.fn();
		const disposeFirst = ticker.subscribe('reused', first);
		ticker.unsubscribe('reused');
		ticker.subscribe('reused', replacement);

		disposeFirst();
		runFrame(16);

		expect(replacement).toHaveBeenCalledOnce();
	});

	it('binds a disposer to registration identity when the callback object is reused', () => {
		const callback = vi.fn();
		const disposeFirst = ticker.subscribe('same-callback', callback);
		ticker.subscribe('same-callback', callback);

		disposeFirst();
		runFrame(16);

		expect(callback).toHaveBeenCalledOnce();
	});

	it('stops the loop when the last subscriber leaves and restarts it on the next subscribe', () => {
		const disposeFirst = ticker.subscribe('a', vi.fn());
		ticker.subscribe('b', vi.fn());

		disposeFirst();
		expect(cancelFrame).not.toHaveBeenCalled();

		ticker.unsubscribe('b');
		expect(cancelFrame).toHaveBeenCalledTimes(1);
		expect(frames.size).toBe(0);

		const third = vi.fn();
		const disposeThird = ticker.subscribe('c', third);
		expect(requestFrame).toHaveBeenCalledTimes(2);
		runFrame(100);
		runFrame(116);
		expect(third).toHaveBeenLastCalledWith(expect.any(Number), 16);

		disposeThird();
		expect(cancelFrame).toHaveBeenCalledTimes(2);
		expect(frames.size).toBe(0);
	});
});
