// pressBounce: Svelte action for tactile tap-press feedback on touch devices.
// Layer 2 of the two-layer tactile-feedback system.
//
// Gated by:
//   - Touch capability without a hover-capable fine pointer.
// Pointer-capable devices, including hybrids, use their CSS press baseline.
//
// Reduced-motion: pressBounce stays active because it is <200ms scale feedback
// on user action, not a vestibular trigger.
//
// Pair with class="tap-press" (Layer 1 CSS baseline) for layered feedback.
// Layer 1 is the optional @yesid/motion/tap-feedback.css public import and
// remains copyable from packages/motion/tap-feedback.css.

import { shouldAnimate } from '../policy.js';
import { duration, ease } from '../tokens';

type ActionReturn = { destroy(): void };

const IDENTITY_TRANSFORM = 'matrix(1, 0, 0, 1, 0, 0)';

function readActiveTransform(node: HTMLElement): string | null {
	const value = getComputedStyle(node).transform;
	if (!value || value === 'none' || value === IDENTITY_TRANSFORM) return null;
	return value;
}

export function pressBounce(node: HTMLElement): ActionReturn {
	if (!shouldAnimate('safe-always', 'touch-only') || typeof node.animate !== 'function') {
		return { destroy() {} };
	}

	let activeAnimation: Animation | null = null;

	const cancelActive = () => {
		if (!activeAnimation) return;
		activeAnimation.cancel();
		activeAnimation = null;
	};

	const runAnimation = (keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
		cancelActive();
		const animation = node.animate(keyframes, options);
		// Canceling an active WAAPI animation rejects its `finished` promise with AbortError.
		animation.finished?.catch(() => {});
		activeAnimation = animation;
	};

	const onDown = () => {
		const from = activeAnimation ? (readActiveTransform(node) ?? 'scale(1)') : 'scale(1)';
		runAnimation([{ transform: from }, { transform: 'scale(0.94)' }], {
			duration: duration.instant,
			easing: ease.out,
			fill: 'forwards',
		});
	};

	const onUp = () => {
		const from = activeAnimation ? readActiveTransform(node) : null;
		cancelActive();
		if (!from) return;
		runAnimation([{ transform: from }, { transform: 'scale(1)' }], {
			duration: duration.fast,
			easing: ease.bounce,
		});
	};

	node.addEventListener('pointerdown', onDown);
	node.addEventListener('pointerup', onUp);
	node.addEventListener('pointercancel', onUp);

	return {
		destroy() {
			node.removeEventListener('pointerdown', onDown);
			node.removeEventListener('pointerup', onUp);
			node.removeEventListener('pointercancel', onUp);
			cancelActive();
		},
	};
}
