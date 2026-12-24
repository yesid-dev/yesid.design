import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	floatingPortalTarget,
	placeMeasuredSurface,
	unplacedSurface,
	watchFloatingDismissal,
	type FloatingDismissReason,
} from './floating-surface.js';

function rectOf(left: number, top: number, width: number, height: number): DOMRect {
	return {
		left,
		top,
		right: left + width,
		bottom: top + height,
		width,
		height,
		x: left,
		y: top,
		toJSON: () => ({}),
	} as DOMRect;
}

function mockRect(element: Element, left: number, top: number, width: number, height: number): void {
	vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(rectOf(left, top, width, height));
}

afterEach(() => {
	document.body.innerHTML = '';
	vi.restoreAllMocks();
});

describe('floatingPortalTarget', () => {
	it('returns the enclosing dialog or alertdialog, else undefined', () => {
		const outside = document.createElement('button');
		document.body.append(outside);
		expect(floatingPortalTarget(outside)).toBeUndefined();
		expect(floatingPortalTarget(null)).toBeUndefined();

		const dialog = document.createElement('div');
		dialog.setAttribute('role', 'dialog');
		const insideDialog = document.createElement('button');
		dialog.append(insideDialog);
		document.body.append(dialog);
		expect(floatingPortalTarget(insideDialog)).toBe(dialog);

		const alertDialog = document.createElement('div');
		alertDialog.setAttribute('role', 'alertdialog');
		const insideAlert = document.createElement('span');
		alertDialog.append(insideAlert);
		document.body.append(alertDialog);
		expect(floatingPortalTarget(insideAlert)).toBe(alertDialog);
	});
});

describe('placeMeasuredSurface', () => {
	it('returns an unplaced position when surface or anchor is missing', () => {
		const surface = document.createElement('div');
		expect(placeMeasuredSurface({ surface: null, anchor: { x: 10, y: 10 }, preferredSide: 'bottom' })).toEqual(
			unplacedSurface('bottom'),
		);
		expect(placeMeasuredSurface({ surface, anchor: null, preferredSide: 'right' })).toEqual(
			unplacedSurface('right'),
		);
	});

	it('compensates for a transformed dialog containing block and respects clipping dialog bounds', () => {
		Object.defineProperty(window, 'innerWidth', { configurable: true, value: 800 });
		Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 });

		const dialog = document.createElement('div');
		dialog.setAttribute('role', 'dialog');
		dialog.style.overflow = 'hidden';
		const surface = document.createElement('div');
		surface.style.left = '0px';
		surface.style.top = '0px';
		dialog.append(surface);
		document.body.append(dialog);

		// Dialog starts at (200, 100), sized 300x200. Fixed child at style left/top 0 lands at (200, 100).
		mockRect(dialog, 200, 100, 300, 200);
		mockRect(surface, 200, 100, 140, 50);

		// Anchor near top of dialog so placement flips to bottom inside the clipping dialog.
		const pos = placeMeasuredSurface({
			surface,
			portalTarget: dialog,
			anchor: { x: 420, y: 112, width: 40, height: 24 },
			preferredSide: 'top',
			gap: 10,
			edgePadding: 8,
		});

		expect(pos.placed).toBe(true);
		expect(pos.side).toBe('bottom');
		expect(pos.avoidsAnchor).toBe(true);
		// Clamped inside dialog right edge (500 - 8 - 140 = 352), minus dialog originX (200) = 152.
		expect(pos.left).toBe(152);
		// Below anchor (112 + 24 + 10 = 146), minus dialog originY (100) = 46.
		expect(pos.top).toBe(46);
	});

	it('stays horizontally inside containWithin when clear of the anchor, and falls back otherwise', () => {
		Object.defineProperty(window, 'innerWidth', { configurable: true, value: 800 });
		Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 });

		const card = document.createElement('div');
		const surface = document.createElement('div');
		document.body.append(card, surface);

		mockRect(card, 100, 50, 220, 300);
		mockRect(surface, 0, 0, 160, 60);

		const insideCard = placeMeasuredSurface({
			surface,
			anchor: { x: 300, y: 200, radius: 10 },
			preferredSide: 'top',
			gap: 12,
			edgePadding: 8,
			containWithin: card,
		});
		expect(insideCard.placed).toBe(true);
		expect(insideCard.avoidsAnchor).toBe(true);
		// Clamped to card right edge: 320 - 8 - 160 = 152.
		expect(insideCard.left).toBe(152);

		// Narrow card cannot fit a clear placement beside a full-height anchor, so it falls back to viewport.
		mockRect(card, 100, 0, 180, 140);
		Object.defineProperty(window, 'innerHeight', { configurable: true, value: 140 });
		const fallback = placeMeasuredSurface({
			surface,
			anchor: { x: 180, y: 50, width: 24, height: 40 },
			preferredSide: 'top',
			gap: 12,
			edgePadding: 8,
			containWithin: card,
		});
		expect(fallback.side).toBe('right');
		expect(fallback.avoidsAnchor).toBe(true);
		expect(fallback.left).toBe(216);
	});
});

describe('watchFloatingDismissal', () => {
	it('closes only the topmost surface on Escape and stops propagation before enclosing dialogs', () => {
		const dialog = document.createElement('div');
		dialog.setAttribute('role', 'dialog');
		const surfaceA = document.createElement('div');
		const surfaceB = document.createElement('div');
		dialog.append(surfaceA, surfaceB);
		document.body.append(dialog);

		const events: string[] = [];
		const onDialogEscapeCapture = (event: KeyboardEvent) => {
			if (event.key === 'Escape') events.push('dialog-capture');
		};
		const onDocumentEscape = (event: KeyboardEvent) => {
			if (event.key === 'Escape') events.push('document-bubble');
		};
		dialog.addEventListener('keydown', onDialogEscapeCapture, true);
		document.addEventListener('keydown', onDocumentEscape);

		const stopA = watchFloatingDismissal({
			surface: surfaceA,
			onDismiss: (reason) => events.push(`A:${reason}`),
		});
		const stopB = watchFloatingDismissal({
			surface: surfaceB,
			onDismiss: (reason) => events.push(`B:${reason}`),
		});

		try {
			// First Escape closes only B and never reaches dialog or document.
			surfaceB.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
			expect(events).toEqual(['B:escape']);

			// Second Escape closes only A and still never reaches dialog or document.
			surfaceA.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
			expect(events).toEqual(['B:escape', 'A:escape']);

			// Third Escape passes through to the dialog and document.
			dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
			expect(events).toEqual(['B:escape', 'A:escape', 'dialog-capture', 'document-bubble']);
		} finally {
			stopA();
			stopB();
			dialog.removeEventListener('keydown', onDialogEscapeCapture, true);
			document.removeEventListener('keydown', onDocumentEscape);
		}
	});

	it('does not steal Escape from a dialog when the open surface belongs to the background page', () => {
		const pageSurface = document.createElement('div');
		const dialog = document.createElement('div');
		dialog.setAttribute('role', 'dialog');
		const dialogButton = document.createElement('button');
		dialog.append(dialogButton);
		document.body.append(pageSurface, dialog);

		const pageDismiss = vi.fn();
		const dialogEscape = vi.fn();
		dialog.addEventListener('keydown', (event) => {
			if (event.key === 'Escape') dialogEscape();
		});

		const stop = watchFloatingDismissal({
			surface: pageSurface,
			onDismiss: pageDismiss,
		});

		try {
			dialogButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
			expect(pageDismiss).not.toHaveBeenCalled();
			expect(dialogEscape).toHaveBeenCalledOnce();
		} finally {
			stop();
		}
	});

	it('dismisses on outside pointer press while ignoring presses inside contains', () => {
		const trigger = document.createElement('button');
		const surface = document.createElement('div');
		const insideChild = document.createElement('span');
		surface.append(insideChild);
		const outside = document.createElement('div');
		document.body.append(trigger, surface, outside);

		const reasons: FloatingDismissReason[] = [];
		const stop = watchFloatingDismissal({
			surface,
			contains: [trigger, surface],
			onDismiss: (reason) => reasons.push(reason),
		});

		try {
			trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
			insideChild.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
			expect(reasons).toEqual([]);

			outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
			expect(reasons).toEqual(['outside-press']);
		} finally {
			stop();
		}
	});

	it('dismisses on scroll outside itself and resize, ignoring its own scroll and guarded scroll', () => {
		const surface = document.createElement('div');
		const inner = document.createElement('div');
		surface.append(inner);
		const scroller = document.createElement('div');
		document.body.append(surface, scroller);

		let ignoring = true;
		const reasons: FloatingDismissReason[] = [];
		const stop = watchFloatingDismissal({
			surface,
			ignoreScroll: () => ignoring,
			onDismiss: (reason) => reasons.push(reason),
		});

		try {
			// Scroll inside the surface does not dismiss.
			ignoring = false;
			surface.dispatchEvent(new Event('scroll'));
			inner.dispatchEvent(new Event('scroll'));
			expect(reasons).toEqual([]);

			// Programmatic scroll guarded by ignoreScroll does not dismiss.
			ignoring = true;
			scroller.dispatchEvent(new Event('scroll'));
			expect(reasons).toEqual([]);

			// External scroll dismisses.
			ignoring = false;
			scroller.dispatchEvent(new Event('scroll'));
			expect(reasons).toEqual(['scroll']);
		} finally {
			stop();
		}

		// When dismissOnScroll is false, neither scroll nor resize dismisses.
		const noScrollDismiss = vi.fn();
		const stopNoScroll = watchFloatingDismissal({
			surface,
			dismissOnScroll: false,
			onDismiss: noScrollDismiss,
		});
		try {
			scroller.dispatchEvent(new Event('scroll'));
			window.dispatchEvent(new Event('resize'));
			expect(noScrollDismiss).not.toHaveBeenCalled();
		} finally {
			stopNoScroll();
		}
	});
});
