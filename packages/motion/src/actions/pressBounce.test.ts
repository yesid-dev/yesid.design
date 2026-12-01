import { describe, it, expect, vi, beforeEach } from 'vitest';
import { pressBounce } from './pressBounce';
import { duration, ease } from '../tokens';

// Mock device + reduced-motion
const mockIsTouchDevice = vi.fn();
const mockIsPrefersReducedMotion = vi.fn();
vi.mock('$lib/motion/utils/device', () => ({
	isTouchDevice: () => mockIsTouchDevice(),
}));
vi.mock('$lib/motion/stores/reducedMotion', () => ({
	isPrefersReducedMotion: () => mockIsPrefersReducedMotion(),
}));

describe('pressBounce action', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.spyOn(window, 'matchMedia').mockReturnValue({
			matches: false, media: '', onchange: null, addListener() {}, removeListener() {},
			addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true,
		});
		mockIsTouchDevice.mockReturnValue(true);
		mockIsPrefersReducedMotion.mockReturnValue(false);
	});

	it('attaches pointerdown + pointerup + pointercancel listeners on touch device', () => {
		const el = document.createElement('button');
		const addSpy = vi.spyOn(el, 'addEventListener');
		pressBounce(el);
		expect(addSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function));
		expect(addSpy).toHaveBeenCalledWith('pointerup', expect.any(Function));
		expect(addSpy).toHaveBeenCalledWith('pointercancel', expect.any(Function));
	});

	it('bails on non-touch device (no listeners attached)', () => {
		mockIsTouchDevice.mockReturnValue(false);
		const el = document.createElement('button');
		const addSpy = vi.spyOn(el, 'addEventListener');
		pressBounce(el);
		expect(addSpy).not.toHaveBeenCalled();
	});

	it('gracefully no-ops when Web Animations API is unavailable', () => {
		const el = document.createElement('button');
		Object.defineProperty(el, 'animate', { value: undefined, configurable: true });
		const addSpy = vi.spyOn(el, 'addEventListener');
		const action = pressBounce(el);
		expect(addSpy).not.toHaveBeenCalled();
		expect(() => action.destroy()).not.toThrow();
	});

	it('stays active under prefers-reduced-motion for brief user feedback', () => {
		// <200ms scale feedback on user action is not a vestibular trigger.
		mockIsPrefersReducedMotion.mockReturnValue(true);
		mockIsTouchDevice.mockReturnValue(true);
		const el = document.createElement('button');
		const addSpy = vi.spyOn(el, 'addEventListener');
		pressBounce(el);
		expect(addSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function));
		expect(addSpy).toHaveBeenCalledWith('pointerup', expect.any(Function));
		expect(addSpy).toHaveBeenCalledWith('pointercancel', expect.any(Function));
	});

	it('destroy() removes listeners and cancels active animation', () => {
		const el = document.createElement('button');
		const cancel = vi.fn();
		vi.spyOn(el, 'animate').mockReturnValue({ cancel } as unknown as Animation);
		const removeSpy = vi.spyOn(el, 'removeEventListener');
		const result = pressBounce(el);

		el.dispatchEvent(new Event('pointerdown'));
		result.destroy();

		expect(removeSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function));
		expect(removeSpy).toHaveBeenCalledWith('pointerup', expect.any(Function));
		expect(removeSpy).toHaveBeenCalledWith('pointercancel', expect.any(Function));
		expect(cancel).toHaveBeenCalledTimes(1);
	});

	it('on pointerdown, animates scale to 0.94 with instant duration and ease-out', () => {
		const el = document.createElement('button');
		const animateSpy = vi.spyOn(el, 'animate').mockReturnValue({ cancel: vi.fn() } as unknown as Animation);
		pressBounce(el);

		el.dispatchEvent(new Event('pointerdown'));

		expect(animateSpy).toHaveBeenCalledWith(
			[{ transform: 'scale(1)' }, { transform: 'scale(0.94)' }],
			{
				duration: duration.instant,
				easing: ease.out,
				fill: 'forwards',
			},
		);
	});

	it('on pointerup after the press has moved, cancels previous animation and bounces back from current transform', () => {
		const el = document.createElement('button');
		const firstCancel = vi.fn();
		const animateSpy = vi
			.spyOn(el, 'animate')
			.mockReturnValueOnce({ cancel: firstCancel } as unknown as Animation)
			.mockReturnValueOnce({ cancel: vi.fn() } as unknown as Animation);
		const computedSpy = vi
			.spyOn(window, 'getComputedStyle')
			.mockReturnValue({ transform: 'matrix(0.95, 0, 0, 0.95, 0, 0)' } as CSSStyleDeclaration);
		pressBounce(el);

		el.dispatchEvent(new Event('pointerdown'));
		el.dispatchEvent(new Event('pointerup'));

		expect(firstCancel).toHaveBeenCalledTimes(1);
		expect(animateSpy).toHaveBeenLastCalledWith(
			[{ transform: 'matrix(0.95, 0, 0, 0.95, 0, 0)' }, { transform: 'scale(1)' }],
			{
				duration: duration.fast,
				easing: ease.bounce,
			},
		);
		computedSpy.mockRestore();
	});

	it('on pointerup before the press moves off scale(1), cancels without snapping to 0.94', () => {
		const el = document.createElement('button');
		const firstCancel = vi.fn();
		const animateSpy = vi
			.spyOn(el, 'animate')
			.mockReturnValue({ cancel: firstCancel } as unknown as Animation);
		const computedSpy = vi
			.spyOn(window, 'getComputedStyle')
			.mockReturnValue({ transform: 'matrix(1, 0, 0, 1, 0, 0)' } as CSSStyleDeclaration);
		pressBounce(el);

		el.dispatchEvent(new Event('pointerdown'));
		el.dispatchEvent(new Event('pointerup'));

		expect(firstCancel).toHaveBeenCalledTimes(1);
		expect(animateSpy).toHaveBeenCalledTimes(1);
		computedSpy.mockRestore();
	});

	it('on pointercancel during an active press, runs the release bounce animation (same as pointerup)', () => {
		const el = document.createElement('button');
		const animateSpy = vi
			.spyOn(el, 'animate')
			.mockReturnValue({ cancel: vi.fn() } as unknown as Animation);
		const computedSpy = vi
			.spyOn(window, 'getComputedStyle')
			.mockReturnValue({ transform: 'matrix(0.94, 0, 0, 0.94, 0, 0)' } as CSSStyleDeclaration);
		pressBounce(el);

		el.dispatchEvent(new Event('pointerdown'));
		el.dispatchEvent(new Event('pointercancel'));

		expect(animateSpy).toHaveBeenLastCalledWith(
			[{ transform: 'matrix(0.94, 0, 0, 0.94, 0, 0)' }, { transform: 'scale(1)' }],
			{
				duration: duration.fast,
				easing: ease.bounce,
			},
		);
		computedSpy.mockRestore();
	});

	it('on pointercancel without an active press, does not animate', () => {
		const el = document.createElement('button');
		const animateSpy = vi.spyOn(el, 'animate').mockReturnValue({ cancel: vi.fn() } as unknown as Animation);
		pressBounce(el);

		el.dispatchEvent(new Event('pointercancel'));

		expect(animateSpy).not.toHaveBeenCalled();
	});
});
