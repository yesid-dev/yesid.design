import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { createRawSnippet, tick } from 'svelte';
import { afterEach, expect, it, vi } from 'vitest';
import { desktop } from '../state/desktop.js';
import SurfaceRail from './SurfaceRail.svelte';

afterEach(() => cleanup());

it('exposes the compact dialog only while the sheet is present and closes via the single X button', async () => {
	const viewport = vi.spyOn(desktop, 'current', 'get').mockReturnValue(false);
	try {
		const view = render(SurfaceRail, {
			rail: createRawSnippet(() => ({ render: () => '<p>Service filters</p>' })),
			label: 'Controls',
			openAria: 'Open controls',
			closeAria: 'Close controls',
		});
		expect(view.getByRole('dialog', { hidden: true })).toBeTruthy();
		expect(view.queryByRole('dialog')).toBeNull();

		await fireEvent.click(view.getByRole('button', { name: /Open controls/ }));
		const dialog = view.getByRole('dialog', { name: 'Controls' });
		expect(dialog.textContent).toContain('Service filters');

		const closeBtn = view.getByRole('button', { name: 'Close controls' });
		expect(closeBtn.dataset.slot).toBe('surface-rail-close');
		expect(closeBtn.textContent?.trim()).toBe('');
		expect(closeBtn.querySelector('svg')).not.toBeNull();

		await fireEvent.click(closeBtn);
		expect(view.container.querySelector('[data-slot="surface-rail-mobile"]')?.getAttribute('data-open')).toBe('false');
	} finally {
		viewport.mockRestore();
	}
});

it('resizes across compact, mid, and tall detents via keyboard and handle click', async () => {
	const viewport = vi.spyOn(desktop, 'current', 'get').mockReturnValue(false);
	const ondetentchange = vi.fn();
	try {
		const view = render(SurfaceRail, {
			rail: createRawSnippet(() => ({ render: () => '<p>Service filters</p>' })),
			label: 'Controls',
			handleLabel: 'Resize controls',
			openAria: 'Open controls',
			closeAria: 'Close controls',
			ondetentchange,
		});
		await fireEvent.click(view.getByRole('button', { name: /Open controls/ }));
		const dialog = view.getByRole('dialog', { name: 'Controls' });
		const handle = view.getByRole('slider', { name: 'Resize controls' });
		expect(dialog.dataset.detent).toBe('mid');
		expect(handle.getAttribute('aria-valuenow')).toBe('1');

		await fireEvent.keyDown(handle, { key: 'ArrowUp' });
		expect(dialog.dataset.detent).toBe('tall');
		expect(ondetentchange).toHaveBeenLastCalledWith('tall');

		await fireEvent.keyDown(handle, { key: 'Home' });
		expect(dialog.dataset.detent).toBe('compact');
		expect(ondetentchange).toHaveBeenLastCalledWith('compact');

		await fireEvent.click(handle);
		expect(dialog.dataset.detent).toBe('mid');
		expect(ondetentchange).toHaveBeenLastCalledWith('mid');
	} finally {
		viewport.mockRestore();
	}
});

it('opens and closes cleanly via controlled open and imperative openSheet when showPill is false, returning focus to the external trigger', async () => {
	const viewport = vi.spyOn(desktop, 'current', 'get').mockReturnValue(false);
	const onOpenChange = vi.fn();
	const trigger = document.createElement('button');
	trigger.type = 'button';
	trigger.textContent = 'Filter map';
	document.body.append(trigger);
	try {
		const view = render(SurfaceRail, {
			rail: createRawSnippet(() => ({ render: () => '<p>Map controls</p>' })),
			label: 'Controls',
			openAria: 'Open controls',
			closeAria: 'Close controls',
			showPill: false,
			onOpenChange,
		});
		expect(view.container.querySelector('.surface-rail-pill')).toBeNull();
		expect(view.container.querySelector('[data-slot="surface-rail-mobile"]')?.getAttribute('data-pill')).toBe('false');

		trigger.focus();
		expect(document.activeElement).toBe(trigger);

		view.component.openSheet();
		await tick();
		expect(onOpenChange).toHaveBeenLastCalledWith(true);
		expect(view.getByRole('dialog', { name: 'Controls' }).textContent).toContain('Map controls');
		expect(trigger.getAttribute('aria-hidden')).toBe('true');

		view.component.closeSheet();
		await tick();
		await tick();
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
		await vi.waitFor(() => {
			expect(trigger.getAttribute('aria-hidden')).toBeNull();
			expect(document.activeElement).toBe(trigger);
		});
	} finally {
		trigger.remove();
		viewport.mockRestore();
	}
});

it('performs zero layout reads on SurfaceRail during pointermove drags', async () => {
	const viewport = vi.spyOn(desktop, 'current', 'get').mockReturnValue(false);
	try {
		const view = render(SurfaceRail, {
			rail: createRawSnippet(() => ({ render: () => '<p>Service filters</p>' })),
			label: 'Controls',
			handleLabel: 'Resize controls',
			openAria: 'Open controls',
			closeAria: 'Close controls',
		});
		await fireEvent.click(view.getByRole('button', { name: /Open controls/ }));
		const dialog = view.getByRole('dialog', { name: 'Controls' });
		const handle = view.getByRole('slider', { name: 'Resize controls' });

		let captured: number | undefined;
		dialog.setPointerCapture = (id) => void (captured = id);
		dialog.hasPointerCapture = (id) => captured === id;
		dialog.releasePointerCapture = () => void (captured = undefined);
		const rectSpy = vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue({ height: 500 } as DOMRect);
		const styleSpy = vi.spyOn(window, 'getComputedStyle');

		try {
			const makePointer = (type: string, clientY: number, timeStamp: number) => {
				const event = new PointerEvent(type, {
					bubbles: true,
					pointerId: 1,
					isPrimary: true,
					button: 0,
					clientY,
				});
				Object.defineProperty(event, 'timeStamp', { value: timeStamp });
				return event;
			};

			handle.dispatchEvent(makePointer('pointerdown', 400, 0));
			expect(rectSpy).toHaveBeenCalledTimes(1);

			rectSpy.mockClear();
			styleSpy.mockClear();
			for (let step = 1; step <= 8; step++) {
				window.dispatchEvent(makePointer('pointermove', 400 - step * 12, step * 60));
			}
			await tick();
			expect(dialog.dataset.dragging).toBe('true');
			expect(rectSpy).toHaveBeenCalledTimes(0);
			expect(styleSpy).toHaveBeenCalledTimes(0);

			window.dispatchEvent(makePointer('pointerup', 304, 700));
			await tick();
			expect(dialog.dataset.dragging).toBeUndefined();
			expect(dialog.dataset.customHeight).toBe('true');
			expect(rectSpy).toHaveBeenCalledTimes(0);
			expect(styleSpy).toHaveBeenCalledTimes(0);
		} finally {
			rectSpy.mockRestore();
			styleSpy.mockRestore();
		}
	} finally {
		viewport.mockRestore();
	}
});
