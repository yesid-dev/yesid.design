// use:magnetic: subtle element pull toward the cursor on desktop.
//
// WHY: Interactive elements should feel responsive to the cursor beyond just a colour
// change. A 2-3px pull makes a button feel "aware" and increases perceived interactivity.
//
// Disabled on:
//   - Devices without a hover-capable fine pointer
//   - Reduced-motion preference
//
// Usage: <a use:magnetic={{ strength: 3, radius: 50 }}>

import { shouldAnimate } from '../policy.js';
import { createRectCache } from '../utils/rectInvalidation.js';

export interface MagneticParams {
	/** Max displacement in px. Default: 3 */
	strength?: number;
	/** Distance from element centre within which the pull applies, in px. Default: 50 */
	radius?: number;
}

export function magnetic(node: HTMLElement, params: MagneticParams = {}) {
	if (!shouldAnimate('motion-gated', 'pointer')) {
		return { update() {}, destroy() {} };
	}

	let { strength = 3, radius = 50 } = params;
	// Measured on entry and kept until anything scrolls or the window resizes.
	const rect = createRectCache(node);
	let offset: { dx: number; dy: number } | null = null;
	let frame = 0;

	function render() {
		frame = 0;
		if (!offset) return;
		const { dx, dy } = offset;
		const distance = Math.sqrt(dx * dx + dy * dy);
		if (distance > radius) {
			node.style.transform = '';
			return;
		}
		const factor = (1 - distance / radius) * strength;
		node.style.transform = `translate(${(dx / radius) * factor}px, ${(dy / radius) * factor}px)`;
	}

	function cancel() {
		if (frame) cancelAnimationFrame(frame);
		frame = 0;
		offset = null;
	}

	function onPointerEnter() {
		rect.get();
		node.style.transition = 'transform var(--duration-instant) ease-out';
	}

	// Moves only record the offset; the transform is written once per frame.
	function onMouseMove(e: MouseEvent) {
		const box = rect.get();
		offset = { dx: e.clientX - (box.left + box.width / 2), dy: e.clientY - (box.top + box.height / 2) };
		if (!frame) frame = requestAnimationFrame(render);
	}

	function onMouseLeave() {
		cancel();
		rect.clear();
		node.style.transition = 'transform var(--duration-slow) var(--ease-bounce)';
		node.style.transform = '';
	}

	function onPointerLeave() {
		rect.clear();
	}

	node.addEventListener('pointerenter', onPointerEnter);
	node.addEventListener('mousemove', onMouseMove);
	node.addEventListener('mouseleave', onMouseLeave);
	node.addEventListener('pointerleave', onPointerLeave);

	return {
		update(newParams: MagneticParams) {
			strength = newParams.strength ?? 3;
			radius = newParams.radius ?? 50;
		},
		destroy() {
			node.removeEventListener('pointerenter', onPointerEnter);
			node.removeEventListener('mousemove', onMouseMove);
			node.removeEventListener('mouseleave', onMouseLeave);
			node.removeEventListener('pointerleave', onPointerLeave);
			cancel();
			rect.clear();
			node.style.transform = '';
		}
	};
}
