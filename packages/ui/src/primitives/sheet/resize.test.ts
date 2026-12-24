import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	SheetResize,
	type SheetDetent,
	type SheetResizeOptions,
	type SheetResizePanelOptions,
	type SheetResizeStop,
} from './resize.svelte.js';

const detents: readonly SheetDetent[] = [
	{ id: 'peek', size: '120px', label: 'Peek' },
	{ id: 'half', size: '50%', label: 'Half' },
	{ id: 'full', size: '90%', label: 'Full' },
];

const railStops: readonly SheetResizeStop<'compact' | 'mid' | 'tall'>[] = [
	{ id: 'compact', size: '42%' },
	{ id: 'mid', size: '68%' },
	{ id: 'tall', size: '100%' },
];

let teardown: (() => void) | undefined;

afterEach(() => {
	teardown?.();
	teardown = undefined;
	document.body.replaceChildren();
});

const pointer = (type: string, clientY: number, timeStamp: number) => {
	const event = new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, button: 0, clientY });
	Object.defineProperty(event, 'timeStamp', { value: timeStamp });
	return event;
};

function withViewport<T>(height: number, run: () => T): T {
	const descriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight');
	Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
	try {
		return run();
	} finally {
		if (descriptor) Object.defineProperty(window, 'innerHeight', descriptor);
	}
}

function mountPanel<Id extends string>(
	stops: readonly SheetResizeStop<Id>[],
	initial: Id,
	extra?: Partial<Omit<SheetResizeOptions<Id>, 'stops' | 'detent' | 'handleLabel' | 'onChange'>>,
	startHeight: () => number = () => window.innerHeight / 2,
	panelOptions?: SheetResizePanelOptions,
) {
	let current: Id = initial;
	const onChange = vi.fn((next: Id) => {
		current = next;
	});
	const resize = new SheetResize<Id>({
		stops: () => stops,
		detent: () => current,
		handleLabel: () => 'Sheet height',
		onChange,
		...extra,
	});
	const node = document.createElement('div');
	const handle = document.createElement('div');
	handle.setAttribute('data-sheet-handle', '');
	handle.setAttribute('role', 'slider');
	node.append(handle);
	document.body.append(node);

	let captured: number | undefined;
	node.setPointerCapture = (id) => void (captured = id);
	node.hasPointerCapture = (id) => captured === id;
	node.releasePointerCapture = () => void (captured = undefined);
	node.getBoundingClientRect = () => ({ height: startHeight() }) as DOMRect;

	const action = resize.panel(node, panelOptions);
	teardown = action.destroy;
	return { resize, node, handle, onChange, setDetent: (id: Id) => void (current = id), update: action.update };
}

describe('SheetResize stops, height expressions and keyboard', () => {
	it('computes viewport CSS heights, floors mixed units on short viewports and validates stops', () => {
		let current: string | undefined = 'peek';
		const resize = new SheetResize({
			stops: () => detents,
			detent: () => current,
			handleLabel: () => 'Height',
			onChange: (id) => void (current = id),
		});

		expect(resize.validateStop()).toBe('peek');
		expect(resize.height).toBe('120px');
		current = 'half';
		expect(resize.height).toBe('max(120px, 50dvh)');
		current = 'full';
		expect(resize.height).toBe('max(120px, 50dvh, 90dvh)');
		current = 'missing';
		expect(resize.validateStop()).toBe('peek');

		const percentOnly = new SheetResize({
			stops: () => [{ id: 'a', size: '30%' }, { id: 'b', size: '60%' }],
			detent: () => 'b',
			handleLabel: () => 'Height',
			onChange: () => {},
		});
		expect(percentOnly.height).toBe('60dvh');
		expect(percentOnly.handle['aria-valuetext']).toBe('60%');

		const check = (stops: readonly SheetResizeStop[]) =>
			new SheetResize({ stops: () => stops, detent: () => undefined, handleLabel: () => 'H', onChange: () => {} }).validateStop();
		expect(() => check([])).toThrow('at least two');
		expect(() => check([detents[0]!])).toThrow('at least two');
		expect(() => check([detents[0]!, detents[0]!])).toThrow('unique');
		expect(() => check([{ id: 'bad', size: '-1px' as SheetDetent['size'] }, { id: 'ok', size: '50%' }])).toThrow('positive');
		expect(() => check([...detents].reverse())).toThrow('smallest');
		expect(() => check([detents[1]!, { id: 'x', size: '40%' }])).toThrow('smallest');

		// On a 200px viewport, 50% (100px) floors to 120px instead of reversing below peek.
		withViewport(200, () => {
			const { handle, onChange } = mountPanel(detents, 'peek', undefined, () => 120);
			handle.dispatchEvent(pointer('pointerdown', 200, 0));
			window.dispatchEvent(pointer('pointermove', 160, 400));
			window.dispatchEvent(pointer('pointerup', 160, 700));
			expect(onChange).toHaveBeenCalledWith('full');
		});
	});

	it('maps slider keys with endpoint clamping, tap cycling and hugStop', () => {
		let current: 'compact' | 'mid' | 'tall' = 'mid';
		const onChange = vi.fn((id: 'compact' | 'mid' | 'tall') => void (current = id));
		const resize = new SheetResize({
			stops: () => railStops,
			detent: () => current,
			handleLabel: () => 'Controls',
			hugStop: 'mid',
			bounds: { min: 'var(--min)', max: 'var(--max)' },
			onChange,
		});

		expect(resize.height).toBeUndefined();
		expect(resize.maxHeight).toBe('min(68dvh, var(--max))');
		expect(resize.handle['aria-valuenow']).toBe(1);
		expect(resize.handle['aria-valuemax']).toBe(2);

		const press = (key: string) => {
			const event = new KeyboardEvent('keydown', { key, cancelable: true });
			resize.handle.onkeydown(event);
			return event.defaultPrevented;
		};

		expect(press('ArrowUp')).toBe(true);
		expect(resize.height).toBe('min(100dvh, var(--max))');
		expect(press('ArrowRight')).toBe(true);
		expect(press('PageDown')).toBe(true);
		expect(resize.height).toBe('min(68dvh, var(--max))');
		expect(press('ArrowDown')).toBe(true);
		expect(press('ArrowLeft')).toBe(true);
		expect(press('End')).toBe(true);
		expect(press('Home')).toBe(true);
		expect(press('PageUp')).toBe(true);
		expect(press(' ')).toBe(true);
		expect(press('Enter')).toBe(true);
		expect(press('Escape')).toBe(false);
		resize.handle.onclick();

		expect(onChange.mock.calls.map(([id]) => id)).toEqual([
			'tall', 'mid', 'compact', 'tall', 'compact', 'mid', 'tall', 'compact', 'mid',
		]);
	});
});

describe('SheetResize pointer drag, snap, flick, free height and bounds cache', () => {
	it('snaps nearest on slow release, flicks in direction, clamps endpoints and suppresses trailing click', () => {
		withViewport(1000, () => {
			let start = 500;
			const { resize, handle, onChange } = mountPanel(detents, 'half', undefined, () => start);
			handle.addEventListener('click', resize.handle.onclick);

			// Slow release at 300px lands on peek; trailing synthetic click is suppressed.
			handle.dispatchEvent(pointer('pointerdown', 300, 0));
			window.dispatchEvent(pointer('pointermove', 500, 400));
			expect(resize.height).toBe('300px');
			window.dispatchEvent(pointer('pointerup', 500, 700));
			handle.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
			expect(resize.active?.id).toBe('peek');

			// Slow release at 350px lands on half.
			start = 120;
			handle.dispatchEvent(pointer('pointerdown', 500, 800));
			window.dispatchEvent(pointer('pointermove', 270, 1200));
			window.dispatchEvent(pointer('pointerup', 270, 1500));
			expect(resize.active?.id).toBe('half');

			// Fast upward flick advances to full; fast downward flick steps down to half.
			start = 500;
			handle.dispatchEvent(pointer('pointerdown', 400, 2000));
			window.dispatchEvent(pointer('pointermove', 350, 2050));
			window.dispatchEvent(pointer('pointerup', 350, 2060));
			expect(resize.active?.id).toBe('full');

			start = 600;
			handle.dispatchEvent(pointer('pointerdown', 400, 3000));
			window.dispatchEvent(pointer('pointermove', 450, 3050));
			window.dispatchEvent(pointer('pointerup', 450, 3060));
			expect(resize.active?.id).toBe('half');

			// Sub-threshold tap lets click cycle through to full.
			onChange.mockClear();
			handle.dispatchEvent(pointer('pointerdown', 400, 3500));
			window.dispatchEvent(pointer('pointerup', 402, 3550));
			handle.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
			expect(onChange).toHaveBeenCalledWith('full');
		});
	});

	it('keeps touch drags alive on child lostpointercapture and aborts on panel loss', () => {
		const { resize, node, handle, onChange } = mountPanel(detents, 'half');
		handle.dispatchEvent(pointer('pointerdown', 600, 0));
		window.dispatchEvent(pointer('pointermove', 580, 300));
		expect(node.hasPointerCapture(1)).toBe(true);
		handle.dispatchEvent(pointer('lostpointercapture', 580, 310));
		window.dispatchEvent(pointer('pointermove', 400, 600));
		expect(resize.dragging).toBe(true);
		expect(resize.height).toBe(`${window.innerHeight / 2 + 200}px`);
		window.dispatchEvent(pointer('pointerup', 400, 900));
		expect(onChange).toHaveBeenCalledWith('full');
		expect(resize.dragging).toBe(false);

		onChange.mockClear();
		handle.dispatchEvent(pointer('pointerdown', 600, 1000));
		window.dispatchEvent(pointer('pointermove', 560, 1200));
		node.dispatchEvent(pointer('lostpointercapture', 560, 1210));
		window.dispatchEvent(pointer('pointerup', 300, 1500));
		expect(onChange).not.toHaveBeenCalled();
		expect(resize.dragging).toBe(false);
	});

	it('clamps stops to CSS max bound so a slow drag to ceiling lands on tall', () => {
		withViewport(844, () => {
			const capped: readonly SheetResizeStop[] = [
				{ id: 'compact', size: '42%' },
				{ id: 'mid', size: '68%' },
				{ id: 'tall', size: '88%' },
			];
			const { resize, handle, onChange } = mountPanel(
				capped,
				'mid',
				{ bounds: { min: '132px', max: '644px' } },
				() => 574,
			);
			handle.dispatchEvent(pointer('pointerdown', 300, 0));
			window.dispatchEvent(pointer('pointermove', 230, 600));
			expect(resize.height).toBe('clamp(132px, 644px, 644px)');
			window.dispatchEvent(pointer('pointerup', 230, 900));
			expect(onChange).toHaveBeenCalledWith('tall');
			expect(resize.dragging).toBe(false);
		});
	});

	it('holds free height on slow release, snaps on flick and clears on keyboard or reset', () => {
		withViewport(844, () => {
			let start = 500;
			const { resize, handle, onChange, setDetent } = mountPanel(
				railStops,
				'mid',
				{ freeHeight: true, bounds: { min: '132px', max: '820px' } },
				() => start,
			);

			// Slow upward drag holds 680px.
			handle.dispatchEvent(pointer('pointerdown', 400, 0));
			window.dispatchEvent(pointer('pointermove', 220, 600));
			window.dispatchEvent(pointer('pointerup', 220, 900));
			expect(resize.hasCustomHeight).toBe(true);
			expect(resize.height).toBe('clamp(132px, 680px, 820px)');
			expect(resize.maxHeight).toBe('820px');
			expect(onChange).not.toHaveBeenCalled();

			// Slow drag below compact holds 180px.
			handle.dispatchEvent(pointer('pointerdown', 300, 1000));
			window.dispatchEvent(pointer('pointermove', 620, 1600));
			window.dispatchEvent(pointer('pointerup', 620, 1900));
			expect(resize.height).toBe('clamp(132px, 180px, 820px)');
			expect(onChange).toHaveBeenLastCalledWith('compact');

			// Home on compact clears custom height without duplicate onChange.
			onChange.mockClear();
			resize.handle.onkeydown(new KeyboardEvent('keydown', { key: 'Home', cancelable: true }));
			expect(resize.hasCustomHeight).toBe(false);
			expect(onChange).not.toHaveBeenCalled();

			// Fast upward flick (> 0.4 px/ms) snaps to tall and clears custom height.
			handle.dispatchEvent(pointer('pointerdown', 400, 2000));
			window.dispatchEvent(pointer('pointermove', 340, 2040));
			window.dispatchEvent(pointer('pointerup', 300, 2060));
			expect(resize.hasCustomHeight).toBe(false);
			expect(resize.active?.id).toBe('tall');

			// Moderate flicks (+0.45 and -0.45 px/ms) step cleanly to tall and mid.
			setDetent('mid');
			start = 574;
			handle.dispatchEvent(pointer('pointerdown', 400, 3000));
			window.dispatchEvent(pointer('pointermove', 378, 3050));
			window.dispatchEvent(pointer('pointerup', 355, 3100));
			expect(resize.hasCustomHeight).toBe(false);
			expect(resize.active?.id).toBe('tall');

			start = 768;
			handle.dispatchEvent(pointer('pointerdown', 400, 4000));
			window.dispatchEvent(pointer('pointermove', 422, 4050));
			window.dispatchEvent(pointer('pointerup', 445, 4100));
			expect(resize.hasCustomHeight).toBe(false);
			expect(resize.active?.id).toBe('mid');

			// Downward flick releasing below compact collapses to min bound instead of rebounding up.
			start = 260;
			handle.dispatchEvent(pointer('pointerdown', 400, 5000));
			window.dispatchEvent(pointer('pointermove', 440, 5040));
			window.dispatchEvent(pointer('pointerup', 490, 5080));
			expect(resize.hasCustomHeight).toBe(true);
			expect(resize.height).toBe('clamp(132px, 132px, 820px)');
			expect(resize.active?.id).toBe('compact');

			resize.reset();
			expect(resize.hasCustomHeight).toBe(false);
		});
	});

	it('ignores excluded controls, inner scrollers, manages window listeners and reads zero layout during moves', () => {
		withViewport(844, () => {
			let rafCallback: FrameRequestCallback | undefined;
			const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
				rafCallback = cb;
				return 1;
			});
			const cancelRaf = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
			const add = vi.spyOn(window, 'addEventListener');
			const remove = vi.spyOn(window, 'removeEventListener');
			const host = document.createElement('div');
			document.body.append(host);

			try {
				const { resize, node, handle } = mountPanel(
					railStops,
					'mid',
					{ freeHeight: true, bounds: { min: '132px', max: '820px' } },
					() => 500,
					{ active: true, host, boundsKey: 'true:mid' },
				);
				rafCallback?.(0);
				expect(add.mock.calls.filter(([type]) => type.startsWith('pointer'))).toHaveLength(0);

				// Excluded controls and overflowing scrollers do not start a drag.
				const button = document.createElement('button');
				const noDrag = document.createElement('div');
				noDrag.setAttribute('data-sheet-no-drag', '');
				const scroller = document.createElement('div');
				scroller.style.overflowY = 'auto';
				Object.defineProperty(scroller, 'scrollHeight', { value: 400 });
				Object.defineProperty(scroller, 'clientHeight', { value: 100 });
				const inner = document.createElement('p');
				scroller.append(inner);
				node.append(button, noDrag, scroller);

				for (const target of [button, noDrag, inner]) {
					target.dispatchEvent(pointer('pointerdown', 400, 0));
					window.dispatchEvent(pointer('pointermove', 300, 100));
					expect(resize.dragging).toBe(false);
					window.dispatchEvent(pointer('pointerup', 300, 150));
				}

				// Active drag attaches window pointer listeners, does zero layout reads per move, and cleans up.
				const rectSpy = vi.spyOn(node, 'getBoundingClientRect');
				const styleSpy = vi.spyOn(window, 'getComputedStyle');
				try {
					handle.dispatchEvent(pointer('pointerdown', 400, 200));
					expect(add.mock.calls.filter(([type]) => type.startsWith('pointer')).map(([type]) => type)).toEqual([
						'pointermove', 'pointerup', 'pointercancel',
					]);
					expect(rectSpy).toHaveBeenCalledTimes(1);

					rectSpy.mockClear();
					styleSpy.mockClear();
					for (let step = 1; step <= 10; step++) {
						window.dispatchEvent(pointer('pointermove', 400 - step * 15, 200 + step * 50));
					}
					expect(resize.height).toBe('clamp(132px, 650px, 820px)');
					expect(rectSpy).toHaveBeenCalledTimes(0);
					expect(styleSpy).toHaveBeenCalledTimes(0);

					window.dispatchEvent(pointer('pointerup', 250, 900));
					expect(rectSpy).toHaveBeenCalledTimes(0);
					expect(styleSpy).toHaveBeenCalledTimes(0);
					expect(remove.mock.calls.filter(([type]) => type.startsWith('pointer'))).toHaveLength(3);

					// Destroying mid-drag detaches active window listeners.
					add.mockClear();
					remove.mockClear();
					handle.dispatchEvent(pointer('pointerdown', 400, 1000));
					expect(add.mock.calls.filter(([type]) => type.startsWith('pointer'))).toHaveLength(3);
					teardown?.();
					teardown = undefined;
					expect(remove.mock.calls.filter(([type]) => type.startsWith('pointer'))).toHaveLength(3);
				} finally {
					rectSpy.mockRestore();
					styleSpy.mockRestore();
				}
			} finally {
				raf.mockRestore();
				cancelRaf.mockRestore();
				add.mockRestore();
				remove.mockRestore();
			}
		});
	});
});
