import { untrack } from 'svelte';
import { observeSize } from '@yesid/motion/utils/scroll';

/** Minimum vertical flick speed (px/ms) that snaps to the next stop instead of holding free height. */
const FLICK_VELOCITY = 0.4;

/** @param {string} size */
function parseSize(size) {
	const match = /^(\d+(?:\.\d+)?)(px|%)$/.exec(size);
	if (!match || Number(match[1]) <= 0) {
		throw new Error(`Sheet detent size must be positive px or %: ${size}`);
	}
	return { value: Number(match[1]), unit: /** @type {'px' | '%'} */ (match[2]) };
}

/**
 * Structural checks only: viewport-dependent order between px and % stops cannot throw at runtime.
 * @param {readonly { id: string; size: string }[]} stops
 */
function validateStops(stops) {
	if (stops.length < 2) throw new Error('Sheet requires at least two detents');
	if (new Set(stops.map((stop) => stop.id)).size !== stops.length) {
		throw new Error('Sheet detent ids must be unique');
	}
	/** @type {Partial<Record<'px' | '%', number>>} */
	const last = {};
	for (const { size } of stops) {
		const { value, unit } = parseSize(size);
		if (value <= (last[unit] ?? 0)) {
			throw new Error('Sheet detents must be ordered from smallest to largest');
		}
		last[unit] = value;
	}
}

/**
 * Pixel heights at a viewport. A stop never resolves below an earlier one, so mixed units that
 * cross on a short viewport (120px vs 50%) collapse together instead of reversing.
 * @param {readonly { size: string }[]} stops
 * @param {number} viewport
 */
function resolveHeights(stops, viewport) {
	let floor = 0;
	return stops.map(({ size }) => {
		const { value, unit } = parseSize(size);
		floor = Math.max(floor, unit === '%' ? (value * viewport) / 100 : value);
		return floor;
	});
}

/** @param {string} size */
function cssSize(size) {
	const { value, unit } = parseSize(size);
	return `${value}${unit === '%' ? 'dvh' : 'px'}`;
}

/**
 * CSS height for stop `index`, floored by every earlier stop, matching resolveHeights.
 * @param {readonly { size: string }[]} stops
 * @param {number} index
 */
function cssHeight(stops, index) {
	const prefix = stops.slice(0, index + 1);
	const units = new Set(prefix.map((stop) => parseSize(stop.size).unit));
	const stop = stops[index];
	if (units.size === 1 && stop) return cssSize(stop.size);
	return `max(${prefix.map((item) => cssSize(item.size)).join(', ')})`;
}

/**
 * Positive velocity means growing. Flicks choose the next stop beyond release height.
 * @param {readonly number[]} heights
 * @param {number} height
 * @param {number} velocity
 */
function snapIndex(heights, height, velocity) {
	if (velocity > FLICK_VELOCITY) {
		const next = heights.findIndex((stop) => stop > height);
		return next < 0 ? heights.length - 1 : next;
	}
	if (velocity < -FLICK_VELOCITY) {
		for (let i = heights.length - 1; i >= 0; i--) {
			const stop = heights[i];
			if (stop !== undefined && stop < height) return i;
		}
		return 0;
	}
	return heights.reduce(
		(best, stop, i) =>
			Math.abs(stop - height) < Math.abs((heights[best] ?? Infinity) - height) ? i : best,
		0,
	);
}

/**
 * @param {string} key
 * @param {number} index
 * @param {number} count
 */
function keyNextIndex(key, index, count) {
	if (count <= 0) return null;
	switch (key) {
		case 'ArrowUp':
		case 'ArrowRight':
		case 'PageUp':
			return Math.min(index + 1, count - 1);
		case 'ArrowDown':
		case 'ArrowLeft':
		case 'PageDown':
			return Math.max(index - 1, 0);
		case 'Home':
			return 0;
		case 'End':
			return count - 1;
		case 'Enter':
		case ' ':
			return (index + 1) % count;
		default:
			return null;
	}
}

/**
 * Native scrolling stops at its own scroll container, before content's touch-action.
 * @param {Element} target
 * @param {HTMLElement} panel
 */
function isExcludedTarget(target, panel) {
	if (
		target.closest(
			'button,a[href],input,select,textarea,[contenteditable],[data-sheet-no-drag]',
		)
	) {
		return true;
	}
	if (target.closest('[role=slider]:not([data-sheet-handle])')) return true;
	for (let node = /** @type {Element | null} */ (target); node && node !== panel; node = node.parentElement) {
		if (/auto|scroll/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) {
			return true;
		}
	}
	return false;
}

/**
 * @param {HTMLElement} node
 * @param {string} minCss
 * @param {string} maxCss
 */
function measureCssBounds(node, minCss, maxCss) {
	const prevTransitionProperty = node.style.transitionProperty;
	const prevHeight = node.style.height;
	const prevMaxHeight = node.style.maxHeight;
	node.style.transitionProperty = 'transform, opacity';
	node.style.maxHeight = maxCss;
	node.style.height = minCss;
	const min = Number.parseFloat(getComputedStyle(node).height);
	node.style.height = maxCss;
	const max = Number.parseFloat(getComputedStyle(node).height);
	node.style.height = prevHeight;
	node.style.maxHeight = prevMaxHeight;
	void getComputedStyle(node).height;
	node.style.transitionProperty = prevTransitionProperty;
	return {
		min: Number.isFinite(min) && min > 0 ? min : undefined,
		max: Number.isFinite(max) && max > 0 ? max : undefined,
	};
}

/**
 * Owns bottom-sheet resize state across pointer drag, keyboard, and handle tap:
 * current stop, cached CSS bounds, live drag height, optional free height, and handle attributes.
 */
export class SheetResize {
	#readStops;
	#readDetent;
	#readHandleLabel;
	#readEnabled;
	#freeHeight;
	#hugStop;
	#bounds;
	#onChange;

	/** @type {number | undefined} */
	#dragHeight = $state(undefined);
	/** @type {number | undefined} */
	#customHeight = $state(undefined);
	#resized = $state(false);
	/** @type {(() => void) | undefined} */
	#abortActiveDrag;

	/** @param {import('./resize.svelte.js').SheetResizeOptions<any>} options */
	constructor(options) {
		this.#readStops = options.stops;
		this.#readDetent = options.detent;
		this.#readHandleLabel = options.handleLabel;
		this.#readEnabled = options.enabled ?? (() => true);
		this.#freeHeight = options.freeHeight ?? false;
		this.#hugStop = options.hugStop;
		this.#bounds = options.bounds;
		this.#onChange = options.onChange;
	}

	#isEnabled() {
		return this.#readEnabled() && this.#readStops().length > 0;
	}

	#index() {
		const stops = this.#readStops();
		if (!stops.length) return -1;
		const current = this.#readDetent();
		const found = stops.findIndex((stop) => stop.id === current);
		return found >= 0 ? found : 0;
	}

	get active() {
		if (!this.#isEnabled()) return undefined;
		return this.#readStops()[this.#index()];
	}

	get dragging() {
		return this.#isEnabled() && this.#dragHeight !== undefined;
	}

	get hasCustomHeight() {
		return this.#isEnabled() && this.#customHeight !== undefined;
	}

	get height() {
		const active = this.active;
		if (!active) return undefined;
		if (this.#dragHeight !== undefined) {
			return this.#bounds
				? `clamp(${this.#bounds.min}, ${this.#dragHeight}px, ${this.#bounds.max})`
				: `${this.#dragHeight}px`;
		}
		if (this.#customHeight !== undefined) {
			return this.#bounds
				? `clamp(${this.#bounds.min}, ${this.#customHeight}px, ${this.#bounds.max})`
				: `${this.#customHeight}px`;
		}
		if (this.#hugStop !== undefined && !this.#resized && active.id === this.#hugStop) {
			return undefined;
		}
		const stopHeight = cssHeight(this.#readStops(), this.#index());
		return this.#bounds ? `min(${stopHeight}, ${this.#bounds.max})` : stopHeight;
	}

	get maxHeight() {
		const active = this.active;
		if (!active || !this.#bounds) return undefined;
		if (this.#dragHeight !== undefined || this.#customHeight !== undefined) {
			return this.#bounds.max;
		}
		return `min(${cssHeight(this.#readStops(), this.#index())}, ${this.#bounds.max})`;
	}

	get handle() {
		const stops = this.#readStops();
		const index = Math.max(0, this.#index());
		const active = stops[index];
		return {
			'data-sheet-handle': /** @type {''} */ (''),
			role: /** @type {'slider'} */ ('slider'),
			tabindex: /** @type {0} */ (0),
			'aria-label': this.#readHandleLabel(),
			'aria-orientation': /** @type {'vertical'} */ ('vertical'),
			'aria-valuemin': 0,
			'aria-valuemax': Math.max(0, stops.length - 1),
			'aria-valuenow': index,
			'aria-valuetext': active ? (active.label ?? active.size) : undefined,
			onkeydown: this.#onHandleKeyDown,
			onclick: this.#onHandleClick,
		};
	}

	validateStop() {
		const stops = this.#readStops();
		validateStops(stops);
		return stops[this.#index()].id;
	}

	reset() {
		this.#abortActiveDrag?.();
		this.#dragHeight = undefined;
		this.#customHeight = undefined;
	}

	/**
	 * @param {number} nextIndex
	 * @param {number | undefined} nextCustomHeight
	 */
	#applyStop(nextIndex, nextCustomHeight) {
		const stops = this.#readStops();
		const next = stops[nextIndex];
		if (!next) return;
		const currentId = stops[this.#index()]?.id;
		this.#dragHeight = undefined;
		this.#customHeight = nextCustomHeight;
		this.#resized = true;
		if (next.id !== currentId) this.#onChange(next.id);
	}

	/** @param {KeyboardEvent} event */
	#onHandleKeyDown = (event) => {
		if (!this.#isEnabled()) return;
		const next = keyNextIndex(event.key, this.#index(), this.#readStops().length);
		if (next === null) return;
		event.preventDefault();
		this.#applyStop(next, undefined);
	};

	#onHandleClick = () => {
		if (!this.#isEnabled()) return;
		const count = this.#readStops().length;
		if (!count) return;
		this.#applyStop((this.#index() + 1) % count, undefined);
	};

	/**
	 * Svelte action that wires pointer drag and cached CSS bounds observation to the sheet panel.
	 * @param {HTMLElement} node
	 * @param {import('./resize.svelte.js').SheetResizePanelOptions} [initialOptions]
	 */
	panel = (node, initialOptions) => {
		let panelOptions = initialOptions ?? {};
		/** @type {{ id: number; y: number; start: number; heights: number[]; minBound: number; maxBound: number; active: boolean; samples: { y: number; t: number }[] } | undefined} */
		let drag;
		let suppressClick = false;
		let listening = false;
		/** @type {{ min: number | undefined; max: number | undefined } | null} */
		let cachedBounds = null;
		/** @type {(() => void) | undefined} */
		let stopBoundsObserver;

		const isActive = () =>
			(panelOptions.active ?? true) && this.#isEnabled() && this.#readStops().length >= 2;

		const ensureBounds = () => {
			if (!this.#bounds) return { min: undefined, max: undefined };
			if (cachedBounds !== null) return cachedBounds;
			cachedBounds = measureCssBounds(node, this.#bounds.min, this.#bounds.max);
			return cachedBounds;
		};

		const setupBoundsObserver = () => {
			stopBoundsObserver?.();
			stopBoundsObserver = undefined;
			cachedBounds = null;

			const bounds = this.#bounds;
			if (!bounds || !(panelOptions.active ?? true)) return;
			const hasExplicitHost = 'host' in panelOptions;
			const host = panelOptions.host;
			if (hasExplicitHost && !host) return;

			const view = node.ownerDocument.defaultView;
			const visualViewport = view?.visualViewport;
			let frame = 0;

			const updateBounds = () => {
				frame = 0;
				if (untrack(() => this.#dragHeight !== undefined)) return;
				cachedBounds = measureCssBounds(node, bounds.min, bounds.max);
			};
			const scheduleBounds = () => {
				if (!view) {
					updateBounds();
					return;
				}
				if (frame) return;
				frame = view.requestAnimationFrame(updateBounds);
			};

			scheduleBounds();
			/** @type {(() => void)[]} */
			const cleanups = [];
			if (host) cleanups.push(observeSize(host, scheduleBounds));
			cleanups.push(observeSize(node.ownerDocument.documentElement, scheduleBounds));
			view?.addEventListener('resize', scheduleBounds);
			visualViewport?.addEventListener('resize', scheduleBounds);

			stopBoundsObserver = () => {
				if (frame) view?.cancelAnimationFrame(frame);
				for (const stop of cleanups) stop();
				view?.removeEventListener('resize', scheduleBounds);
				visualViewport?.removeEventListener('resize', scheduleBounds);
			};
		};

		const detachWindow = () => {
			if (!listening) return;
			listening = false;
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', finish);
			window.removeEventListener('pointercancel', finish);
		};

		const attachWindow = () => {
			if (listening) return;
			listening = true;
			window.addEventListener('pointermove', move);
			window.addEventListener('pointerup', finish);
			window.addEventListener('pointercancel', finish);
		};

		const abortDrag = () => {
			if (!drag) return;
			const id = drag.id;
			drag = undefined;
			detachWindow();
			if (node.hasPointerCapture?.(id)) node.releasePointerCapture(id);
		};

		/** @param {PointerEvent} event */
		const down = (event) => {
			if (!isActive()) return;
			if (
				!event.isPrimary ||
				event.button !== 0 ||
				!(event.target instanceof Element) ||
				isExcludedTarget(event.target, node)
			) {
				return;
			}
			const stops = this.#readStops();
			validateStops(stops);
			const rawHeights = resolveHeights(stops, window.innerHeight);
			const { min: floor, max: ceiling } = ensureBounds();
			const heights =
				ceiling !== undefined ? rawHeights.map((stop) => Math.min(stop, ceiling)) : rawHeights;
			const minBound = floor !== undefined ? Math.min(heights[0], floor) : heights[0];
			const maxBound = Math.max(minBound, heights.at(-1));
			drag = {
				id: event.pointerId,
				y: event.clientY,
				start: node.getBoundingClientRect().height,
				heights,
				minBound,
				maxBound,
				active: false,
				samples: [{ y: event.clientY, t: event.timeStamp }],
			};
			suppressClick = false;
			attachWindow();
		};

		/** @param {PointerEvent} event */
		const move = (event) => {
			if (!drag || event.pointerId !== drag.id) return;
			if (!drag.active && Math.abs(event.clientY - drag.y) < 6) return;
			if (!drag.active) {
				node.setPointerCapture(event.pointerId);
				drag.active = true;
			}
			event.preventDefault();
			drag.samples = [
				...drag.samples.filter((sample) => event.timeStamp - sample.t <= 100),
				{ y: event.clientY, t: event.timeStamp },
			];
			this.#dragHeight = Math.max(
				drag.minBound,
				Math.min(drag.maxBound, drag.start + drag.y - event.clientY),
			);
			this.#resized = true;
		};

		/** @param {PointerEvent} event */
		const finish = (event) => {
			if (!drag || event.pointerId !== drag.id) return;
			const current = drag;
			drag = undefined;
			detachWindow();
			if (!current.active) return;
			suppressClick = event.type === 'pointerup';
			if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId);

			if (event.type === 'pointerup') {
				const sample = current.samples.find((item) => event.timeStamp - item.t <= 100);
				const velocity =
					sample && event.timeStamp > sample.t
						? (sample.y - event.clientY) / (event.timeStamp - sample.t)
						: 0;
				const clamped = Math.max(
					current.minBound,
					Math.min(current.maxBound, current.start + current.y - event.clientY),
				);
				const snapped = snapIndex(current.heights, clamped, velocity);
				const committedCustom = this.#freeHeight
					? velocity < -FLICK_VELOCITY && clamped < current.heights[0]
						? current.minBound
						: Math.abs(velocity) > FLICK_VELOCITY
							? undefined
							: clamped
					: undefined;
				this.#applyStop(snapped, committedCustom);
				return;
			}

			this.#dragHeight = undefined;
		};

		// Touch pointers start implicitly captured by the touched child. Taking capture for the sheet
		// makes that child fire lostpointercapture, which bubbles here; only the sheet's own loss ends a drag.
		/** @param {PointerEvent} event */
		const lost = (event) => {
			if (event.target === node) finish(event);
		};

		/** @param {MouseEvent} event */
		const click = (event) => {
			if (suppressClick) {
				event.preventDefault();
				event.stopImmediatePropagation();
				suppressClick = false;
			}
		};

		this.#abortActiveDrag = abortDrag;
		setupBoundsObserver();
		node.addEventListener('pointerdown', down);
		node.addEventListener('lostpointercapture', lost);
		node.addEventListener('click', click, true);

		return {
			/** @param {import('./resize.svelte.js').SheetResizePanelOptions} [nextOptions] */
			update: (nextOptions) => {
				const prev = panelOptions;
				panelOptions = nextOptions ?? {};
				if (!(panelOptions.active ?? true)) {
					abortDrag();
					this.#dragHeight = undefined;
				}
				if (
					prev.active !== panelOptions.active ||
					prev.host !== panelOptions.host ||
					prev.boundsKey !== panelOptions.boundsKey
				) {
					setupBoundsObserver();
				}
			},
			destroy: () => {
				if (this.#abortActiveDrag === abortDrag) this.#abortActiveDrag = undefined;
				abortDrag();
				stopBoundsObserver?.();
				stopBoundsObserver = undefined;
				node.removeEventListener('pointerdown', down);
				node.removeEventListener('lostpointercapture', lost);
				node.removeEventListener('click', click, true);
			},
		};
	};
}
