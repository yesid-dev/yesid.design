import { afterEach, expect, it, vi } from 'vitest';
import { sheetDrag } from './drag.js';
import type { SheetDetent } from './detents.js';

const detents: SheetDetent[] = [
	{ id: 'peek', size: '100px', label: 'Peek' },
	{ id: 'half', size: '50%', label: 'Half' },
	{ id: 'full', size: '90%', label: 'Full' },
];

let teardown: (() => void) | undefined;
afterEach(() => {
	teardown?.();
	document.body.replaceChildren();
});

function mount() {
	const node = document.createElement('div');
	const handle = document.createElement('span');
	node.append(handle);
	document.body.append(node);
	let captured: number | undefined;
	node.setPointerCapture = (id) => void (captured = id);
	node.hasPointerCapture = (id) => captured === id;
	node.releasePointerCapture = () => void (captured = undefined);
	node.getBoundingClientRect = () => ({ height: window.innerHeight / 2 }) as DOMRect;
	const change = vi.fn();
	const height = vi.fn();
	teardown = sheetDrag(node, () => ({ detents, change, height })).destroy;
	return { node, handle, change, height };
}

const pointer = (type: string, clientY: number, timeStamp: number) => {
	const event = new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, button: 0, clientY });
	Object.defineProperty(event, 'timeStamp', { value: timeStamp });
	return event;
};

it('keeps a touch drag alive when the touched child loses its implicit capture', () => {
	const { node, handle, change, height } = mount();
	const start = 600;
	handle.dispatchEvent(pointer('pointerdown', start, 0));
	window.dispatchEvent(pointer('pointermove', start - 20, 300));
	expect(node.hasPointerCapture(1)).toBe(true);
	// Taking capture for the sheet releases the child's implicit touch capture; that event bubbles.
	handle.dispatchEvent(pointer('lostpointercapture', start - 20, 310));
	window.dispatchEvent(pointer('pointermove', start - 200, 600));
	expect(height).toHaveBeenLastCalledWith(window.innerHeight / 2 + 200);
	expect(height).not.toHaveBeenCalledWith(undefined);
	window.dispatchEvent(pointer('pointerup', start - 200, 900));
	expect(change).toHaveBeenCalledWith(2);
	expect(height).toHaveBeenLastCalledWith(undefined);
});

it('ends the drag without snapping when the sheet itself loses capture', () => {
	const { node, handle, change, height } = mount();
	handle.dispatchEvent(pointer('pointerdown', 600, 0));
	window.dispatchEvent(pointer('pointermove', 560, 300));
	node.dispatchEvent(pointer('lostpointercapture', 560, 310));
	window.dispatchEvent(pointer('pointerup', 300, 600));
	expect(change).not.toHaveBeenCalled();
	expect(height).toHaveBeenLastCalledWith(undefined);
});

it('clamps detent stops to maxHeight so a slow drag to ceiling lands on tall', () => {
	const innerHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight');
	Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
	try {
		const railDetents: SheetDetent[] = [
			{ id: 'compact', size: '42%', label: '42%' },
			{ id: 'mid', size: '68%', label: '68%' },
			{ id: 'tall', size: '88%', label: '88%' },
		];
		const node = document.createElement('div');
		const handle = document.createElement('span');
		node.append(handle);
		document.body.append(node);
		let captured: number | undefined;
		node.setPointerCapture = (id) => void (captured = id);
		node.hasPointerCapture = (id) => captured === id;
		node.releasePointerCapture = () => void (captured = undefined);
		node.getBoundingClientRect = () => ({ height: 574 }) as DOMRect;
		const change = vi.fn();
		const height = vi.fn();
		teardown = sheetDrag(node, () => ({
			detents: railDetents,
			change,
			height,
			maxHeight: () => 644,
		})).destroy;

		// Slowly drag upward 70px (574 -> 644 ceiling), which is below the uncapped 658.3px midpoint.
		handle.dispatchEvent(pointer('pointerdown', 300, 0));
		window.dispatchEvent(pointer('pointermove', 230, 600));
		expect(height).toHaveBeenLastCalledWith(644);
		window.dispatchEvent(pointer('pointerup', 230, 900));
		expect(change).toHaveBeenCalledWith(2);
		expect(height).toHaveBeenLastCalledWith(undefined);
	} finally {
		if (innerHeight) Object.defineProperty(window, 'innerHeight', innerHeight);
	}
});

it('commits arbitrary height on slow release and snaps to detent on fast flick when commit is provided', () => {
	const innerHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight');
	Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
	try {
		const railDetents: SheetDetent[] = [
			{ id: 'compact', size: '42%', label: '42%' },
			{ id: 'mid', size: '68%', label: '68%' },
			{ id: 'tall', size: '100%', label: '100%' },
		];
		const node = document.createElement('div');
		const handle = document.createElement('span');
		node.append(handle);
		document.body.append(node);
		let captured: number | undefined;
		node.setPointerCapture = (id) => void (captured = id);
		node.hasPointerCapture = (id) => captured === id;
		node.releasePointerCapture = () => void (captured = undefined);
		node.getBoundingClientRect = () => ({ height: 500 }) as DOMRect;
		const change = vi.fn();
		const height = vi.fn();
		const commit = vi.fn();
		teardown = sheetDrag(node, () => ({
			detents: railDetents,
			change,
			height,
			minHeight: () => 132,
			maxHeight: () => 820,
			commit,
		})).destroy;

		// Controlled upward drag to 680px holds 680px rather than snapping to 574px or 820px.
		handle.dispatchEvent(pointer('pointerdown', 400, 0));
		window.dispatchEvent(pointer('pointermove', 220, 600));
		expect(height).toHaveBeenLastCalledWith(680);
		window.dispatchEvent(pointer('pointerup', 220, 900));
		expect(commit).toHaveBeenLastCalledWith(680, 1);
		expect(change).not.toHaveBeenCalled();

		// Dragging below compact detent down to minHeight (132px) is allowed and held.
		handle.dispatchEvent(pointer('pointerdown', 300, 1000));
		window.dispatchEvent(pointer('pointermove', 620, 1600));
		expect(height).toHaveBeenLastCalledWith(180);
		window.dispatchEvent(pointer('pointerup', 620, 1900));
		expect(commit).toHaveBeenLastCalledWith(180, 0);

		// Fast upward flick (> 0.4 px/ms) clears custom height so sheet animates to tall detent.
		handle.dispatchEvent(pointer('pointerdown', 400, 2000));
		window.dispatchEvent(pointer('pointermove', 340, 2040));
		window.dispatchEvent(pointer('pointerup', 300, 2060));
		expect(commit).toHaveBeenLastCalledWith(undefined, 2);

		// Moderate upward flick (+0.45 px/ms, between 0.4 and 0.5) still advances to the next detent.
		node.getBoundingClientRect = () => ({ height: 574 }) as DOMRect;
		handle.dispatchEvent(pointer('pointerdown', 400, 3000));
		window.dispatchEvent(pointer('pointermove', 378, 3050));
		window.dispatchEvent(pointer('pointerup', 355, 3100));
		expect(commit).toHaveBeenLastCalledWith(undefined, 2);

		// Moderate downward flick (-0.45 px/ms, between -0.5 and -0.4) steps down cleanly to mid detent.
		node.getBoundingClientRect = () => ({ height: 768 }) as DOMRect;
		handle.dispatchEvent(pointer('pointerdown', 400, 4000));
		window.dispatchEvent(pointer('pointermove', 422, 4050));
		window.dispatchEvent(pointer('pointerup', 445, 4100));
		expect(commit).toHaveBeenLastCalledWith(undefined, 1);

		// Downward flick releasing below the compact detent collapses to minHeight instead of rebounding up.
		node.getBoundingClientRect = () => ({ height: 260 }) as DOMRect;
		handle.dispatchEvent(pointer('pointerdown', 400, 5000));
		window.dispatchEvent(pointer('pointermove', 440, 5040));
		window.dispatchEvent(pointer('pointerup', 490, 5080));
		expect(commit).toHaveBeenLastCalledWith(132, 0);
	} finally {
		if (innerHeight) Object.defineProperty(window, 'innerHeight', innerHeight);
	}
});

it('attaches window pointer listeners only during an active pointer interaction and cleans up on end or destroy', () => {
	const add = vi.spyOn(window, 'addEventListener');
	const remove = vi.spyOn(window, 'removeEventListener');
	try {
		const { handle } = mount();
		expect(add.mock.calls.filter(([type]) => type.startsWith('pointer'))).toHaveLength(0);

		// A short tap attaches on pointerdown and detaches on pointerup even below the drag threshold.
		handle.dispatchEvent(pointer('pointerdown', 600, 0));
		expect(add.mock.calls.filter(([type]) => type.startsWith('pointer')).map(([type]) => type)).toEqual([
			'pointermove',
			'pointerup',
			'pointercancel',
		]);
		window.dispatchEvent(pointer('pointerup', 601, 50));
		expect(remove.mock.calls.filter(([type]) => type.startsWith('pointer')).map(([type]) => type)).toEqual([
			'pointermove',
			'pointerup',
			'pointercancel',
		]);

		// Destroying mid-drag detaches the active window listeners.
		add.mockClear();
		remove.mockClear();
		handle.dispatchEvent(pointer('pointerdown', 600, 100));
		expect(add.mock.calls.filter(([type]) => type.startsWith('pointer'))).toHaveLength(3);
		teardown?.();
		teardown = undefined;
		expect(remove.mock.calls.filter(([type]) => type.startsWith('pointer'))).toHaveLength(3);
	} finally {
		add.mockRestore();
		remove.mockRestore();
	}
});
