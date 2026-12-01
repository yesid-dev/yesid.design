// Network control placement and compact scroll-direction visibility helpers for SiteHeader.

/**
 * Matches the DOM order of the header's network control to its CSS placement so keyboard tab order
 * follows visual order on both wide (inline before trailing controls) and compact (below pill) widths.
 */
export function orderNetwork(
	control: HTMLElement | undefined,
	trailing: HTMLElement | undefined,
): void {
	const pill = control?.parentElement as (HTMLElement & {
		moveBefore?: (node: Node, before: Node | null) => void;
	}) | null | undefined;
	if (!control || !trailing || !pill) return;

	const below = getComputedStyle(control).position === 'absolute';
	control.toggleAttribute('data-network-below', below);
	const before = below ? null : trailing;
	if (control.nextElementSibling === before) return;
	if (typeof pill.moveBefore === 'function') {
		pill.moveBefore(control, before);
	} else {
		const focused = control.ownerDocument.activeElement;
		pill.insertBefore(control, before);
		if ((focused instanceof HTMLElement || focused instanceof SVGElement) && control.contains(focused)) {
			focused.focus({ preventScroll: true });
		}
	}
}

/**
 * Hides the compact network switcher on downward scroll and reveals it on upward scroll, near the
 * top of the page, on focus inside the control, or while a picker popup is open.
 */
export function followPageScroll(
	node: HTMLElement,
	onHiddenChange: (hidden: boolean) => void,
) {
	const doc = node.ownerDocument.documentElement;
	const view = node.ownerDocument.defaultView!;
	const readScrollY = () => {
		const raw = Math.max(0, view.scrollY);
		if (doc.scrollHeight <= 0) return raw;
		return Math.min(raw, Math.max(0, doc.scrollHeight - doc.clientHeight));
	};
	let lastY = readScrollY();
	let downAccum = 0;
	let upAccum = 0;
	let hidden = false;
	const setHidden = (next: boolean) => {
		if (hidden === next) return;
		hidden = next;
		onHiddenChange(next);
	};
	const isLocked = () =>
		node.matches(':focus-within') ||
		node.querySelector('[aria-expanded="true"]') !== null ||
		node.closest('.app-frame-chrome.tall-chrome') !== null;
	const update = () => {
		const y = readScrollY();
		const delta = y - lastY;
		lastY = y;
		if (y <= 48 || isLocked()) {
			downAccum = 0;
			upAccum = 0;
			setHidden(false);
			return;
		}
		if (delta > 0) {
			upAccum = 0;
			downAccum += delta;
			if (y > 64 && downAccum >= 24) setHidden(true);
		} else if (delta < 0) {
			downAccum = 0;
			upAccum += -delta;
			if (upAccum >= 6) setHidden(false);
		}
	};
	const onFocusIn = () => {
		downAccum = 0;
		upAccum = 0;
		setHidden(false);
	};
	const onResize = () => {
		lastY = readScrollY();
		if (lastY <= 48 || isLocked()) {
			downAccum = 0;
			upAccum = 0;
			setHidden(false);
		}
	};
	view.addEventListener('scroll', update, { passive: true });
	view.addEventListener('resize', onResize);
	node.addEventListener('focusin', onFocusIn);
	update();
	return {
		destroy() {
			view.removeEventListener('scroll', update);
			view.removeEventListener('resize', onResize);
			node.removeEventListener('focusin', onFocusIn);
		},
	};
}
