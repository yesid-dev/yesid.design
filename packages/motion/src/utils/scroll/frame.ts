/** Work for one animation frame: every `read` of the frame runs before any `write`. */
export interface FrameTask {
	/** Layout reads: rects, scroll offsets, computed styles. */
	read?(): void;
	/** DOM writes, run after every task's reads in the same frame. */
	write?(): void;
}

/** A scroller: the window, an element that scrolls, the visual viewport, or `document` for any scroller on the page. */
export type ScrollSource = Window | Element | VisualViewport | Document;

const listeners = new Map<ScrollSource, { tasks: Set<FrameTask>; stop: () => void }>();
const pending = new Set<FrameTask>();
let frame = 0;

function flush(): void {
	frame = 0;
	const tasks = [...pending];
	pending.clear();
	for (const task of tasks) task.read?.();
	for (const task of tasks) task.write?.();
}

/**
 * Run `task` in the next shared animation frame. Repeated requests before that frame run it once,
 * and every task of the frame reads before any of them writes.
 */
export function requestFrame(task: FrameTask): void {
	pending.add(task);
	if (!frame) frame = requestAnimationFrame(flush);
}

/** Drop `task` from the next frame, if it was requested. */
export function cancelFrame(task: FrameTask): void {
	pending.delete(task);
	if (pending.size || !frame) return;
	cancelAnimationFrame(frame);
	frame = 0;
}

/**
 * Run `task` once per animation frame in which `scroller` scrolled. One passive listener serves every
 * task on the same scroller, and one frame serves every scroller. The returned function stops it.
 */
export function scrollFrame(scroller: ScrollSource, task: FrameTask): () => void {
	let entry = listeners.get(scroller);
	if (!entry) {
		const tasks = new Set<FrameTask>();
		const onScroll = () => {
			for (const scheduled of tasks) requestFrame(scheduled);
		};
		// An element's scroll does not bubble; capturing on the document hears them all.
		const capture = 'nodeType' in scroller && scroller.nodeType === 9;
		scroller.addEventListener('scroll', onScroll, { capture, passive: true });
		entry = { tasks, stop: () => scroller.removeEventListener('scroll', onScroll, { capture }) };
		listeners.set(scroller, entry);
	}
	const { tasks, stop } = entry;
	tasks.add(task);
	return () => {
		if (!tasks.delete(task)) return;
		cancelFrame(task);
		if (tasks.size) return;
		listeners.delete(scroller);
		stop();
	};
}
