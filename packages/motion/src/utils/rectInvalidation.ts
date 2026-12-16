/**
 * Element rects cached between pointer moves, dropped together whenever anything scrolls or the
 * window resizes. One capturing scroll listener and one resize listener serve every cached rect,
 * and they are attached only while at least one rect is cached.
 */

const caches = new Set<{ clear(): void }>();
let attached = false;

function invalidate(): void {
	const current = [...caches];
	for (const cache of current) cache.clear();
}

function attach(): void {
	if (attached) return;
	attached = true;
	window.addEventListener('scroll', invalidate, { capture: true, passive: true });
	window.addEventListener('resize', invalidate, { passive: true });
}

function detachIfIdle(): void {
	if (!attached || caches.size) return;
	attached = false;
	window.removeEventListener('scroll', invalidate, { capture: true });
	window.removeEventListener('resize', invalidate);
}

export interface RectCache {
	/** The element's rect, measured at most once until the next scroll, resize or `clear()`. */
	get(): DOMRect;
	/** Drops the cached rect, so the next `get()` measures again. */
	clear(): void;
}

/** A rect cache for `node` that any scroll (in any scroller) or window resize invalidates. */
export function createRectCache(node: Element): RectCache {
	let rect: DOMRect | null = null;
	const cache: RectCache = {
		get() {
			if (!rect) {
				rect = node.getBoundingClientRect();
				caches.add(cache);
				attach();
			}
			return rect;
		},
		clear() {
			rect = null;
			if (caches.delete(cache)) detachIfIdle();
		},
	};
	return cache;
}
