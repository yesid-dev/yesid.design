import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

function mockMatchMedia(reduce: boolean, pointer = true) {
	Object.defineProperty(window, 'matchMedia', {
		writable: true,
		value: vi.fn().mockImplementation((query: string) => ({
			matches: query === '(prefers-reduced-motion: reduce)' ? reduce : pointer,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn()
		}))
	});
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

describe('magnetic action', () => {
	beforeEach(() => {
		mockMatchMedia(false);
		vi.resetModules();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('returns update and destroy methods', async () => {
		const { magnetic } = await import('./magnetic.js');
		const el = document.createElement('a');
		const result = magnetic(el);
		expect(typeof result.update).toBe('function');
		expect(typeof result.destroy).toBe('function');
	});

	it('applies transform on mousemove within radius', async () => {
		const { magnetic } = await import('./magnetic.js');
		const el = document.createElement('a');
		document.body.appendChild(el);

		// Mock bounding rect at (100, 100, 50x50), centre at (125, 125).
		vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
			left: 100,
			top: 100,
			width: 50,
			height: 50,
			right: 150,
			bottom: 150,
			x: 100,
			y: 100,
			toJSON: () => ({})
		});

		const action = magnetic(el, { strength: 3, radius: 50 });

		// Move cursor 20px to the right of centre (within radius); the frame writes the last move only.
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 130, clientY: 125 }));
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 145, clientY: 125 }));
		expect(el.style.transform).toBe('');
		await nextFrame();

		expect(el.style.transform).toBe('translate(0.72px, 0px)');
		action.destroy();
		document.body.removeChild(el);
	});

	it('caches bounding rect across mousemove events and invalidates on scroll, resize and leave', async () => {
		const { magnetic } = await import('./magnetic.js');
		const el = document.createElement('a');

		const rectSpy = vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
			left: 100, top: 100, width: 50, height: 50,
			right: 150, bottom: 150, x: 100, y: 100, toJSON: () => ({})
		});

		const action = magnetic(el, { strength: 3, radius: 50 });
		el.dispatchEvent(new PointerEvent('pointerenter'));
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 140, clientY: 125 }));
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 145, clientY: 125 }));
		expect(rectSpy).toHaveBeenCalledTimes(1);

		window.dispatchEvent(new Event('scroll'));
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 145, clientY: 125 }));
		expect(rectSpy).toHaveBeenCalledTimes(2);

		window.dispatchEvent(new Event('resize'));
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 145, clientY: 125 }));
		expect(rectSpy).toHaveBeenCalledTimes(3);

		el.dispatchEvent(new MouseEvent('mouseleave'));
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 145, clientY: 125 }));
		expect(rectSpy).toHaveBeenCalledTimes(4);

		action.destroy();
	});

	it('clears transform on mouseleave', async () => {
		const { magnetic } = await import('./magnetic.js');
		const el = document.createElement('a');

		vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
			left: 100, top: 100, width: 50, height: 50,
			right: 150, bottom: 150, x: 100, y: 100, toJSON: () => ({})
		});

		const action = magnetic(el, { strength: 3, radius: 50 });
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 145, clientY: 125 }));
		await nextFrame();
		expect(el.style.transform).toContain('translate');
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 140, clientY: 125 }));
		el.dispatchEvent(new MouseEvent('mouseleave'));
		await nextFrame();

		expect(el.style.transform).toBe('');
		action.destroy();
	});

	it('clears transform on destroy', async () => {
		const { magnetic } = await import('./magnetic.js');
		const el = document.createElement('a');

		vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
			left: 100, top: 100, width: 50, height: 50,
			right: 150, bottom: 150, x: 100, y: 100, toJSON: () => ({})
		});

		const action = magnetic(el, { strength: 3, radius: 50 });
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 145, clientY: 125 }));
		await nextFrame();
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 140, clientY: 125 }));
		action.destroy();
		await nextFrame();

		expect(el.style.transform).toBe('');
	});

	it('does nothing when reduced motion is on', async () => {
		mockMatchMedia(true);
		vi.resetModules();
		const { magnetic } = await import('./magnetic.js');
		const el = document.createElement('a');

		vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
			left: 100, top: 100, width: 50, height: 50,
			right: 150, bottom: 150, x: 100, y: 100, toJSON: () => ({})
		});

		magnetic(el);
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 145, clientY: 125 }));
		await nextFrame();

		expect(el.style.transform).toBe('');
	});

	it('does nothing without a hover-capable fine pointer', async () => {
		mockMatchMedia(false, false);
		vi.resetModules();
		const { magnetic } = await import('./magnetic.js');
		const el = document.createElement('a');

		vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
			left: 100, top: 100, width: 50, height: 50,
			right: 150, bottom: 150, x: 100, y: 100, toJSON: () => ({})
		});

		magnetic(el);
		el.dispatchEvent(new MouseEvent('mousemove', { clientX: 145, clientY: 125 }));
		await nextFrame();

		expect(el.style.transform).toBe('');
	});
});
