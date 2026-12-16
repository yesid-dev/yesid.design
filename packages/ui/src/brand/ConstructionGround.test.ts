import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { createRawSnippet, tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ConstructionGround, { type ConstructionGroundProps } from './ConstructionGround.svelte';

const html = (markup: string) => createRawSnippet(() => ({ render: () => markup }));

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

const stubResizeObserver = () =>
	vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

describe('ConstructionGround structure and prop passthrough', () => {
	it('passes layout, floodlight and lighting through to ConstructionProps', () => {
		stubResizeObserver();
		const view = render(ConstructionGround, {
			props: { layout: 'spread', floodlight: true, lighting: true },
		});

		const propsEl = view.container.querySelector('[data-slot="construction-props"]')!;
		expect(propsEl).not.toBeNull();
		expect(propsEl.classList.contains('spread')).toBe(true);
		expect(propsEl.querySelector('[data-construction-fixture]')).not.toBeNull();
		expect(propsEl.querySelector('[data-construction-light]')).not.toBeNull();
		expect(view.container.querySelector('[data-slot="construction-ground-fixtures"]')).toBeNull();
	});

	it('renders fixtures on the same stage outside the moving ConstructionProps group', () => {
		stubResizeObserver();
		const fixtures = html('<div data-testid="stationary-lamp">Lit lamp</div>');
		const view = render(ConstructionGround, { props: { fixtures } });

		const stage = view.container.querySelector('[data-slot="construction-ground-stage"]')!;
		const propsEl = view.container.querySelector('[data-slot="construction-props"]')!;
		const fixturesSlot = view.container.querySelector('[data-slot="construction-ground-fixtures"]')!;
		const lamp = view.getByTestId('stationary-lamp');

		expect(stage.contains(propsEl)).toBe(true);
		expect(stage.contains(fixturesSlot)).toBe(true);
		expect(fixturesSlot.contains(lamp)).toBe(true);
		expect(propsEl.contains(lamp)).toBe(false);
	});

	it('owns revealAt and progress internally rather than accepting caller passthrough', async () => {
		stubResizeObserver();
		// Type-level check: ConstructionGroundProps excludes revealAt and progress.
		// @ts-expect-error ConstructionGround owns revealAt internally
		const _badRevealAt: ConstructionGroundProps = { revealAt: document.createElement('div') };
		// @ts-expect-error ConstructionGround owns progress internally
		const _badProgress: ConstructionGroundProps = { progress: 0.5 };
		expect(_badRevealAt).toBeDefined();
		expect(_badProgress).toBeDefined();

		const root = document.createElement('div');
		Object.defineProperties(root, {
			clientHeight: { value: 800 },
			clientTop: { value: 2 },
			scrollTop: { value: 0, configurable: true },
			scrollHeight: { value: 2000, configurable: true },
		});
		root.getBoundingClientRect = () => new DOMRect(0, 100, 1200, 804);

		const externalMarker = document.createElement('div');
		externalMarker.getBoundingClientRect = () => new DOMRect(0, 0, 1, 1);

		const view = render(ConstructionGround, {
			props: {
				revealRoot: root,
				// Even if forced at runtime, revealAt and progress do not control the ground.
				...({ revealAt: externalMarker, progress: 0 } as Record<string, unknown>),
			},
		});

		const floor = view.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
		const stage = view.container.querySelector('[data-slot="construction-ground-stage"]')!;
		stage.getBoundingClientRect = () => new DOMRect(0, 0, 1200, 240);

		// viewportTop = 102, viewportHeight = 800 -> 95% trigger is at bottom = 102 + 760 = 862.
		// With scrollHeight = 2000, remaining travel > 200 -> range = viewportHeight * 0.25 = 200.
		for (const [bottom, expected] of [
			[902, 0],
			[862, 0],
			[812, 0.25],
			[762, 0.5],
			[662, 1],
			[762, 0.5],
		] as Array<[number, number]>) {
			floor.getBoundingClientRect = () => new DOMRect(0, bottom - 240, 1200, 240);
			root.dispatchEvent(new Event('scroll'));
			await nextFrame();
			await tick();
			expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBe(expected);
		}

		// Short footer below the ground: range clamps to remaining scroll travel so 1.0 lands at max scroll.
		Object.defineProperty(root, 'scrollTop', { value: 300, configurable: true });
		Object.defineProperty(root, 'scrollHeight', { value: 1200, configurable: true });
		// footerTopDoc = (edge = 760) + 300 = 1060 -> remaining = 1200 - 1060 - 40 = 100 (< 200).
		floor.getBoundingClientRect = () => new DOMRect(0, 812 - 240, 1200, 240); // edge = 710, distance = 50
		Object.defineProperty(root, 'scrollTop', { value: 350, configurable: true }); // footerTopDoc = 1060
		root.dispatchEvent(new Event('scroll'));
		await nextFrame();
		await tick();
		expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBeCloseTo(0.5, 4);

		floor.getBoundingClientRect = () => new DOMRect(0, 762 - 240, 1200, 240); // edge = 660, distance = 100
		Object.defineProperty(root, 'scrollTop', { value: 400, configurable: true }); // footerTopDoc = 1060 (max scroll)
		root.dispatchEvent(new Event('scroll'));
		await nextFrame();
		await tick();
		expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBe(1);
	});

	it('skips scroll layout reads while off screen and resumes once IntersectionObserver reports proximity', async () => {
		stubResizeObserver();
		let onIntersect: IntersectionObserverCallback | undefined;
		vi.stubGlobal(
			'IntersectionObserver',
			class {
				constructor(cb: IntersectionObserverCallback) { onIntersect = cb; }
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		);

		const root = document.createElement('div');
		Object.defineProperties(root, {
			clientHeight: { value: 800 },
			clientTop: { value: 0 },
			scrollTop: { value: 0, configurable: true },
			scrollHeight: { value: 4000, configurable: true },
		});
		root.getBoundingClientRect = () => new DOMRect(0, 0, 1200, 800);

		const view = render(ConstructionGround, { props: { revealRoot: root } });
		const floor = view.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
		const measure = vi.fn(() => new DOMRect(0, 3000, 1200, 240));
		floor.getBoundingClientRect = measure;

		// Report off screen: scroll events must not force layout measurements.
		onIntersect!([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
		root.dispatchEvent(new Event('scroll'));
		root.dispatchEvent(new Event('scroll'));
		await nextFrame();
		expect(measure).not.toHaveBeenCalled();
		expect(floor.hasAttribute('data-near')).toBe(false);

		// Report entering proximity margin: updates immediately and tracks scroll again.
		measure.mockReturnValue(new DOMRect(0, 660 - 240, 1200, 240)); // edge = 660 -> progress = 0.5
		onIntersect!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
		await tick();
		expect(measure).toHaveBeenCalledTimes(1);
		expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBe(0.5);
		expect(floor.hasAttribute('data-near')).toBe(true);
	});
});

describe('ConstructionGround focus and keyboard opening', () => {
	it('opens synchronously when focus lands after the ground, but not before it', () => {
		stubResizeObserver();
		const beforeBtn = document.createElement('button');
		beforeBtn.textContent = 'Before';
		const host = document.createElement('div');
		const afterBtn = document.createElement('button');
		afterBtn.textContent = 'Footer link';
		document.body.append(beforeBtn, host, afterBtn);

		try {
			const view = render(ConstructionGround, { target: host });
			const floor = view.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
			expect(floor.dataset.opened).toBeUndefined();

			fireEvent.focusIn(beforeBtn);
			expect(floor.dataset.opened).toBeUndefined();

			// Portaled dialogs/listboxes appended after the ground in document.body must never freeze scroll reveal.
			const portal = document.createElement('div');
			portal.setAttribute('role', 'dialog');
			const portalBtn = document.createElement('button');
			portalBtn.textContent = 'Close controls';
			portal.append(portalBtn);
			document.body.append(portal);
			try {
				fireEvent.focusIn(portalBtn);
				expect(floor.dataset.opened).toBeUndefined();
				fireEvent.keyDown(portalBtn, { key: 'End' });
				expect(floor.dataset.opened).toBeUndefined();
			} finally {
				portal.remove();
			}

			fireEvent.focusIn(afterBtn);
			expect(floor.dataset.opened).toBe('true');
			expect(floor.style.getPropertyValue('--ground-progress')).toBe('1');
		} finally {
			beforeBtn.remove();
			host.remove();
			afterBtn.remove();
		}
	});

	it('opens on End always, and on PageDown or Space only when within two viewports', () => {
		stubResizeObserver();
		vi.stubGlobal('innerHeight', 900);

		const first = render(ConstructionGround);
		const firstFloor = first.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
		firstFloor.getBoundingClientRect = () => new DOMRect(0, 2200, 1200, 0);

		fireEvent.keyDown(document, { key: 'PageDown' });
		expect(firstFloor.dataset.opened).toBeUndefined();
		fireEvent.keyDown(document, { key: ' ' });
		expect(firstFloor.dataset.opened).toBeUndefined();

		// End opens regardless of distance.
		fireEvent.keyDown(document, { key: 'End' });
		expect(firstFloor.dataset.opened).toBe('true');
		first.unmount();

		const second = render(ConstructionGround);
		const secondFloor = second.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
		secondFloor.getBoundingClientRect = () => new DOMRect(0, 1500, 1200, 0);
		fireEvent.keyDown(document, { key: 'PageDown' });
		expect(secondFloor.dataset.opened).toBe('true');
		second.unmount();

		const third = render(ConstructionGround);
		const thirdFloor = third.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
		thirdFloor.getBoundingClientRect = () => new DOMRect(0, 1200, 1200, 0);
		fireEvent.keyDown(document, { key: ' ' });
		expect(thirdFloor.dataset.opened).toBe('true');
		third.unmount();
	});

	it('accounts for visualViewport.offsetTop during pinch-zoomed document scroll', async () => {
		const { tick } = await import('svelte');
		stubResizeObserver();
		const vvListeners = new Map<string, Set<EventListener>>();
		const visualViewport = {
			height: 600,
			offsetTop: 120,
			addEventListener: (type: string, fn: EventListener) => {
				if (!vvListeners.has(type)) vvListeners.set(type, new Set());
				vvListeners.get(type)!.add(fn);
			},
			removeEventListener: (type: string, fn: EventListener) => {
				vvListeners.get(type)?.delete(fn);
			},
		};
		const vvDesc = Object.getOwnPropertyDescriptor(window, 'visualViewport');
		const scrollDesc = Object.getOwnPropertyDescriptor(window, 'scrollY');
		const scrollHeightDesc = Object.getOwnPropertyDescriptor(document.documentElement, 'scrollHeight');
		Object.defineProperty(window, 'visualViewport', { configurable: true, value: visualViewport });
		Object.defineProperty(window, 'scrollY', { configurable: true, get: () => 500 });
		Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => 2400 });
		try {
			const view = render(ConstructionGround);
			const floor = view.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
			// Layout-viewport y=615 with visualViewport offsetTop=120 puts floor at edge=495 inside 600px visual viewport.
			// distance = 600 * 0.95 - 495 = 75; range = 600 * 0.25 = 150 -> progress = 0.5.
			floor.getBoundingClientRect = () => new DOMRect(0, 615, 390, 0);
			for (const fn of vvListeners.get('scroll') ?? []) fn(new Event('scroll'));
			await nextFrame();
			await tick();
			expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBeCloseTo(0.5, 2);
			view.unmount();
		} finally {
			if (vvDesc) Object.defineProperty(window, 'visualViewport', vvDesc);
			else delete (window as unknown as Record<string, unknown>).visualViewport;
			if (scrollDesc) Object.defineProperty(window, 'scrollY', scrollDesc);
			if (scrollHeightDesc) Object.defineProperty(document.documentElement, 'scrollHeight', scrollHeightDesc);
			else delete (document.documentElement as unknown as Record<string, unknown>).scrollHeight;
		}
	});
});

describe('ConstructionGround fixtures marker', () => {
	const floorOf = (container: Element) =>
		container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;

	it('marks only a ground with fixtures, whatever the reveal state', () => {
		stubResizeObserver();
		const bare = render(ConstructionGround, { props: { layout: 'spread', floodlight: true } });
		expect(floorOf(bare.container).hasAttribute('data-fixtures')).toBe(false);
		fireEvent.keyDown(document, { key: 'End' });
		expect(floorOf(bare.container).hasAttribute('data-fixtures')).toBe(false);
		bare.unmount();

		const view = render(ConstructionGround, { props: { fixtures: html('<div>Lit lamp</div>') } });
		const floor = floorOf(view.container);
		expect(floor.dataset.fixtures).toBe('true');
		fireEvent.keyDown(document, { key: 'End' });
		expect(floor.dataset.fixtures).toBe('true');
	});

	it('detaches global document focus and keydown listeners once opened', () => {
		stubResizeObserver();
		const removeSpy = vi.spyOn(document, 'removeEventListener');
		const view = render(ConstructionGround);
		const floor = floorOf(view.container);
		expect(floor.dataset.opened).toBeUndefined();

		fireEvent.keyDown(document, { key: 'End' });
		expect(floor.dataset.opened).toBe('true');
		expect(removeSpy).toHaveBeenCalledWith('focusin', expect.any(Function));
		expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function));
		view.unmount();
		removeSpy.mockRestore();
	});
});
