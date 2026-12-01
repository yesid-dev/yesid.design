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
	let cachedRect: DOMRect | null = null;

	function invalidateRect() {
		cachedRect = null;
	}

	function onPointerEnter() {
		cachedRect = node.getBoundingClientRect();
	}

	function onMouseMove(e: MouseEvent) {
		if (!cachedRect) {
			cachedRect = node.getBoundingClientRect();
		}
		const centreX = cachedRect.left + cachedRect.width / 2;
		const centreY = cachedRect.top + cachedRect.height / 2;
		const dx = e.clientX - centreX;
		const dy = e.clientY - centreY;
		const distance = Math.sqrt(dx * dx + dy * dy);

		if (distance > radius) {
			node.style.transform = '';
			return;
		}

		const factor = (1 - distance / radius) * strength;
		const tx = (dx / radius) * factor;
		const ty = (dy / radius) * factor;
		node.style.transition = 'transform var(--duration-instant) ease-out';
		node.style.transform = `translate(${tx}px, ${ty}px)`;
	}

	function onMouseLeave() {
		cachedRect = null;
		node.style.transition = 'transform var(--duration-slow) var(--ease-bounce)';
		node.style.transform = '';
	}

	node.addEventListener('pointerenter', onPointerEnter);
	node.addEventListener('mousemove', onMouseMove);
	node.addEventListener('mouseleave', onMouseLeave);
	node.addEventListener('pointerleave', invalidateRect);
	window.addEventListener('scroll', invalidateRect, { capture: true, passive: true });
	window.addEventListener('resize', invalidateRect, { passive: true });

	return {
		update(newParams: MagneticParams) {
			strength = newParams.strength ?? 3;
			radius = newParams.radius ?? 50;
		},
		destroy() {
			node.removeEventListener('pointerenter', onPointerEnter);
			node.removeEventListener('mousemove', onMouseMove);
			node.removeEventListener('mouseleave', onMouseLeave);
			node.removeEventListener('pointerleave', invalidateRect);
			window.removeEventListener('scroll', invalidateRect, true);
			window.removeEventListener('resize', invalidateRect);
			cachedRect = null;
			node.style.transform = '';
		}
	};
}
