import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cancelFrame, requestFrame, scrollFrame } from './frame.js';

let frames: FrameRequestCallback[] = [];
const runFrame = () => {
	const callbacks = frames;
	frames = [];
	for (const callback of callbacks) callback(performance.now());
};

beforeEach(() => {
	frames = [];
	vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
	vi.stubGlobal('cancelAnimationFrame', (id: number) => {
		frames.splice(id - 1, 1);
	});
});

afterEach(() => {
	runFrame();
	vi.unstubAllGlobals();
});

describe('scrollFrame', () => {
	it('coalesces scroll events from every scroller into one frame that reads before it writes', () => {
		const scroller = document.createElement('div');
		const log: string[] = [];
		const stopA = scrollFrame(window, { read: () => log.push('read a'), write: () => log.push('write a') });
		const stopB = scrollFrame(scroller, { read: () => log.push('read b'), write: () => log.push('write b') });

		window.dispatchEvent(new Event('scroll'));
		window.dispatchEvent(new Event('scroll'));
		scroller.dispatchEvent(new Event('scroll'));
		expect(log).toEqual([]);
		expect(frames).toHaveLength(1);

		runFrame();
		expect(log).toEqual(['read a', 'read b', 'write a', 'write b']);

		log.length = 0;
		scroller.dispatchEvent(new Event('scroll'));
		runFrame();
		expect(log).toEqual(['read b', 'write b']);
		stopA();
		stopB();
	});

	it('hears only the page itself through the window, whatever the page names its elements', () => {
		const named = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'documentElement' }));
		const add = vi.spyOn(window, 'addEventListener');
		const read = vi.fn();
		const stop = scrollFrame(window, { read });
		expect(add).toHaveBeenCalledWith('scroll', expect.any(Function), { capture: false, passive: true });
		named.dispatchEvent(new Event('scroll', { bubbles: false }));
		expect(frames).toHaveLength(0);
		window.dispatchEvent(new Event('scroll'));
		runFrame();
		expect(read).toHaveBeenCalledTimes(1);
		stop();
		window.dispatchEvent(new Event('scroll'));
		expect(frames).toHaveLength(0);
		named.remove();
	});

	it('hears every scroller on the page through the document', () => {
		const inner = document.body.appendChild(document.createElement('div'));
		const read = vi.fn();
		const stop = scrollFrame(document, { read });
		inner.dispatchEvent(new Event('scroll', { bubbles: false }));
		runFrame();
		expect(read).toHaveBeenCalledTimes(1);
		stop();
		inner.dispatchEvent(new Event('scroll', { bubbles: false }));
		runFrame();
		expect(read).toHaveBeenCalledTimes(1);
		inner.remove();
	});

	it('shares one passive listener per scroller and removes it with the last task', () => {
		const scroller = document.createElement('div');
		const add = vi.spyOn(scroller, 'addEventListener');
		const remove = vi.spyOn(scroller, 'removeEventListener');
		const first = vi.fn();
		const second = vi.fn();
		const stopFirst = scrollFrame(scroller, { read: first });
		const stopSecond = scrollFrame(scroller, { read: second });
		expect(add).toHaveBeenCalledTimes(1);
		expect(add).toHaveBeenCalledWith('scroll', expect.any(Function), { capture: false, passive: true });

		stopFirst();
		expect(remove).not.toHaveBeenCalled();
		scroller.dispatchEvent(new Event('scroll'));
		runFrame();
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledTimes(1);

		stopSecond();
		expect(remove).toHaveBeenCalledTimes(1);
		scroller.dispatchEvent(new Event('scroll'));
		expect(frames).toHaveLength(0);
	});

	it('drops a stopped task from a frame already requested', () => {
		const scroller = document.createElement('div');
		const read = vi.fn();
		const stop = scrollFrame(scroller, { read });
		scroller.dispatchEvent(new Event('scroll'));
		stop();
		runFrame();
		expect(read).not.toHaveBeenCalled();
	});
});

describe('requestFrame', () => {
	it('runs a task once in the next shared frame however often it is requested, unless cancelled', () => {
		const kept = vi.fn();
		const dropped = vi.fn();
		const keptTask = { write: kept };
		const droppedTask = { write: dropped };
		requestFrame(keptTask);
		requestFrame(keptTask);
		requestFrame(droppedTask);
		cancelFrame(droppedTask);
		expect(frames).toHaveLength(1);
		runFrame();
		expect(kept).toHaveBeenCalledTimes(1);
		expect(dropped).not.toHaveBeenCalled();
	});
});
