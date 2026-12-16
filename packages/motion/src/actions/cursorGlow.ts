// use:cursorGlow: pointer-following radial glow on cards.
//
// WHY: Static hover glows feel flat. Tracking the cursor creates a spotlight effect
// that makes cards feel interactive and spatial, like light reacting to your hand.
//
// The action creates and manages its overlay DOM element, so consumers do not
// need a manual <div> with a radial gradient.
//
// Requires a hover-capable fine pointer. SAFE-ALWAYS under reduced motion.
//
// Usage: <div use:cursorGlow={{ intensity: 0.06 }}>
//   Overlay is auto-injected.

import { shouldAnimate } from '../policy.js';
import { createRectCache } from '../utils/rectInvalidation.js';

export interface CursorGlowParams {
	/** Glow intensity 0-1. Default: 0.06 */
	intensity?: number;
	/** Skip auto-inject overlay (for manual overlay usage). Default: false */
	noOverlay?: boolean;
}

// Hosts mounted in the same task read their position together in one microtask, before paint, so
// a page of cards costs one style recalculation instead of one per card.
const positionQueue = new Set<HTMLElement>();

function flushPositions(): void {
	const hosts = [...positionQueue];
	positionQueue.clear();
	const statics = hosts.filter((host) => getComputedStyle(host).position === 'static');
	// The overlay needs the host as its containing block.
	for (const host of statics) host.style.position = 'relative';
}

function containOverlay(host: HTMLElement): void {
	if (!positionQueue.size) queueMicrotask(flushPositions);
	positionQueue.add(host);
}

function glowBackground(intensity: number): string {
	return `radial-gradient(circle at var(--glow-x, 50%) var(--glow-y, 50%), rgba(var(--primary-rgb) / ${intensity}), transparent 60%)`;
}

export function cursorGlow(node: HTMLElement, params: CursorGlowParams = {}) {
	// SAFE-ALWAYS tier: the glow is an opacity-only gradient that
	// follows the pointer; nothing translates or scales.
	if (!shouldAnimate('safe-always', 'pointer')) {
		return { update() {}, destroy() {} };
	}

	const intensity = params.intensity ?? 0.06;
	let overlay: HTMLDivElement | null = null;
	// Measured on entry and kept until anything scrolls or the window resizes.
	const rect = createRectCache(node);
	let point: { x: number; y: number } | null = null;
	let frame = 0;

	// Auto-inject overlay unless opted out
	if (!params.noOverlay) {
		containOverlay(node);
		overlay = document.createElement('div');
		overlay.setAttribute('aria-hidden', 'true');
		overlay.setAttribute('data-glow-overlay', '');
		Object.assign(overlay.style, {
			position: 'absolute',
			inset: '0',
			borderRadius: 'inherit',
			pointerEvents: 'none',
			opacity: '0',
			transition: 'opacity var(--duration-slow) ease',
			background: glowBackground(intensity),
		});
		node.appendChild(overlay);
	}

	function render() {
		frame = 0;
		if (!point) return;
		node.style.setProperty('--glow-x', `${point.x}px`);
		node.style.setProperty('--glow-y', `${point.y}px`);
		if (overlay) overlay.style.opacity = '1';
	}

	function cancel() {
		if (frame) cancelAnimationFrame(frame);
		frame = 0;
		point = null;
	}

	function onPointerEnter() {
		rect.get();
	}

	// Moves only record the point; the glow is written once per frame.
	function onPointerMove(e: PointerEvent) {
		const box = rect.get();
		point = { x: e.clientX - box.left, y: e.clientY - box.top };
		if (!frame) frame = requestAnimationFrame(render);
	}

	function onPointerLeave() {
		cancel();
		rect.clear();
		node.style.removeProperty('--glow-x');
		node.style.removeProperty('--glow-y');
		if (overlay) overlay.style.opacity = '0';
	}

	node.addEventListener('pointerenter', onPointerEnter);
	node.addEventListener('pointermove', onPointerMove);
	node.addEventListener('pointerleave', onPointerLeave);

	return {
		update(newParams: CursorGlowParams) {
			// Update intensity on the overlay if it changes
			if (overlay && newParams.intensity !== undefined) {
				overlay.style.background = glowBackground(newParams.intensity);
			}
		},
		destroy() {
			node.removeEventListener('pointerenter', onPointerEnter);
			node.removeEventListener('pointermove', onPointerMove);
			node.removeEventListener('pointerleave', onPointerLeave);
			positionQueue.delete(node);
			cancel();
			rect.clear();
			node.style.removeProperty('--glow-x');
			node.style.removeProperty('--glow-y');
			if (overlay) {
				overlay.remove();
				overlay = null;
			}
		}
	};
}
