import { FLICK_VELOCITY, resolveHeights, snapIndex, validateDetents, type SheetDetent } from './detents.js';

/** Native scrolling stops at its own scroll container, before content's touch-action. */
function excluded(target: Element, content: HTMLElement): boolean {
	if (target.closest('button,a[href],input,select,textarea,[contenteditable],[data-sheet-no-drag]')) return true;
	if (target.closest('[role=slider]:not([data-sheet-handle])')) return true;
	for (let node: Element | null = target; node && node !== content; node = node.parentElement) {
		if (/auto|scroll/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) return true;
	}
	return false;
}

export function sheetDrag(node: HTMLElement, read: () => {
	detents: readonly SheetDetent[];
	change: (index: number) => void;
	height: (height: number | undefined) => void;
	minHeight?: () => number | undefined;
	maxHeight?: () => number | undefined;
	commit?: (height: number | undefined, detentIndex: number) => void;
}) {
	let drag: {
		id: number;
		y: number;
		start: number;
		heights: number[];
		minBound: number;
		maxBound: number;
		active: boolean;
		samples: { y: number; t: number }[];
	} | undefined;
	let suppressClick = false;
	let listening = false;
	function attachWindow() {
		if (listening) return;
		listening = true;
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', finish);
		window.addEventListener('pointercancel', finish);
	}
	function detachWindow() {
		if (!listening) return;
		listening = false;
		window.removeEventListener('pointermove', move);
		window.removeEventListener('pointerup', finish);
		window.removeEventListener('pointercancel', finish);
	}
	function down(e: PointerEvent) {
		if (read().detents.length < 2) return;
		if (!e.isPrimary || e.button !== 0 || !(e.target instanceof Element) || excluded(e.target, node)) return;
		validateDetents(read().detents);
		const rawHeights = resolveHeights(read().detents, window.innerHeight);
		const ceiling = read().maxHeight?.();
		const heights =
			ceiling !== undefined && Number.isFinite(ceiling) && ceiling > 0
				? rawHeights.map((stop) => Math.min(stop, ceiling))
				: rawHeights;
		const floor = read().minHeight?.();
		const minBound =
			floor !== undefined && Number.isFinite(floor) && floor > 0
				? Math.min(heights[0]!, floor)
				: heights[0]!;
		const maxBound = Math.max(minBound, heights.at(-1)!);
		drag = {
			id: e.pointerId,
			y: e.clientY,
			start: node.getBoundingClientRect().height,
			heights,
			minBound,
			maxBound,
			active: false,
			samples: [{ y: e.clientY, t: e.timeStamp }],
		};
		suppressClick = false;
		attachWindow();
	}
	function move(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.id) return;
		if (!drag.active && Math.abs(e.clientY - drag.y) < 6) return;
		if (!drag.active) { node.setPointerCapture(e.pointerId); drag.active = true; }
		e.preventDefault();
		drag.samples = [...drag.samples.filter(s => e.timeStamp - s.t <= 100), { y: e.clientY, t: e.timeStamp }];
		read().height(Math.max(drag.minBound, Math.min(drag.maxBound, drag.start + drag.y - e.clientY)));
	}
	function finish(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.id) return;
		const current = drag;
		drag = undefined;
		detachWindow();
		if (!current.active) return;
		suppressClick = e.type === 'pointerup';
		if (node.hasPointerCapture(e.pointerId)) node.releasePointerCapture(e.pointerId);
		if (e.type === 'pointerup') {
			const sample = current.samples.find(s => e.timeStamp - s.t <= 100);
			const velocity = sample && e.timeStamp > sample.t ? (sample.y - e.clientY) / (e.timeStamp - sample.t) : 0;
			const clamped = Math.max(current.minBound, Math.min(current.maxBound, current.start + current.y - e.clientY));
			const snapped = snapIndex(current.heights, clamped, velocity);
			const commit = read().commit;
			if (commit) {
				const committed =
					velocity < -FLICK_VELOCITY && clamped < current.heights[0]!
						? current.minBound
						: Math.abs(velocity) > FLICK_VELOCITY
							? undefined
							: clamped;
				commit(committed, snapped);
			} else {
				read().change(snapped);
			}
		}
		read().height(undefined);
	}
	// Touch pointers start implicitly captured by the touched child. Taking capture for the sheet
	// makes that child fire lostpointercapture, which bubbles here; only the sheet's own loss ends a drag.
	function lost(e: PointerEvent) {
		if (e.target === node) finish(e);
	}
	function click(e: MouseEvent) {
		if (suppressClick) { e.preventDefault(); e.stopImmediatePropagation(); suppressClick = false; }
	}
	node.addEventListener('pointerdown', down);
	node.addEventListener('lostpointercapture', lost);
	node.addEventListener('click', click, true);
	return { destroy() {
		drag = undefined;
		detachWindow();
		node.removeEventListener('pointerdown', down);
		node.removeEventListener('lostpointercapture', lost);
		node.removeEventListener('click', click, true);
	} };
}
