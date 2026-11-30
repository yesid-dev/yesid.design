import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { createRawSnippet, tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ConstructionGround, { type ConstructionGroundProps } from './ConstructionGround.svelte';

const html = (markup: string) => createRawSnippet(() => ({ render: () => markup }));

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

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
		expect(propsEl.querySelector('feDiffuseLighting')).not.toBeNull();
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

		const host = view.container.querySelector<HTMLElement>('[data-slot="construction-ground"]')!;
		const floor = view.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
		const stage = view.container.querySelector('[data-slot="construction-ground-stage"]')!;
		stage.getBoundingClientRect = () => new DOMRect(0, 0, 1200, 240);

		// viewportTop = 102, viewportHeight = 800 -> 95% trigger is at top = 102 + 760 = 862.
		// With scrollHeight = 2000, remaining travel > 200 -> range = viewportHeight * 0.25 = 200.
		for (const [top, height, expected] of [
			[902, 0, 0],
			[862, 0, 0],
			[812, 60, 0.25],
			[762, 120, 0.5],
			[662, 240, 1],
			[762, 120, 0.5],
		]) {
			floor.getBoundingClientRect = () => new DOMRect(0, top, 1200, height);
			root.dispatchEvent(new Event('scroll'));
			await tick();
			expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBe(expected);
			expect(Number(host.style.getPropertyValue('--ground-progress'))).toBe(expected);
		}

		// Expanding downward (growing floor.height and scrollHeight together) keeps fullScrollBottom
		// and progress invariant with zero feedback oscillation, even with a short footer below.
		// Base content above groundTopDoc = 1060; footer below = 100; fullHeight = 240 ->
		// fullScrollBottom = 1060 + 240 + 100 = 1400, remaining = 1400 - 1060 - 40 = 300 -> range = 200.
		// Now test an ultra-short footer where remaining < 200: fullScrollBottom = 1200 -> remaining = 100.
		for (const [currentHeight, scrollHeight] of [
			[0, 960],
			[120, 1080],
			[240, 1200],
		]) {
			Object.defineProperty(root, 'scrollHeight', { value: scrollHeight, configurable: true });
			Object.defineProperty(root, 'scrollTop', { value: 350, configurable: true }); // groundTopDoc = 710 + 350 = 1060
			floor.getBoundingClientRect = () => new DOMRect(0, 812, 1200, currentHeight); // edge = 710, distance = 50
			root.dispatchEvent(new Event('scroll'));
			await tick();
			expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBeCloseTo(0.5, 4);
		}

		Object.defineProperty(root, 'scrollHeight', { value: 1200, configurable: true });
		Object.defineProperty(root, 'scrollTop', { value: 400, configurable: true }); // groundTopDoc = 1060 (max scroll)
		floor.getBoundingClientRect = () => new DOMRect(0, 762, 1200, 240); // edge = 660, distance = 100
		root.dispatchEvent(new Event('scroll'));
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
		expect(measure).not.toHaveBeenCalled();

		// Report entering proximity margin: updates immediately and tracks scroll again.
		measure.mockReturnValue(new DOMRect(0, 660, 1200, 120)); // top edge = 660 -> distance = 100, range = 200 -> progress = 0.5
		onIntersect!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
		await tick();
		expect(measure).toHaveBeenCalledTimes(1);
		expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBe(0.5);
	});

	it('updates when an instant scroll jump skips past the IO margin over a tall footer and back to top', async () => {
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
			clientHeight: { value: 600 },
			clientTop: { value: 0 },
			scrollTop: { value: 0, configurable: true },
			scrollHeight: { value: 3600, configurable: true },
		});
		root.getBoundingClientRect = () => new DOMRect(0, 0, 320, 600);

		const view = render(ConstructionGround, { props: { revealRoot: root } });
		const floor = view.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
		const stage = view.container.querySelector('[data-slot="construction-ground-stage"]')!;
		stage.getBoundingClientRect = () => new DOMRect(0, 0, 320, 100);

		// Ground sits at doc y=2000 with a 1600px tall footer below (> 1.5 * 600px).
		let currentTop = 2000;
		const measure = vi.fn(() => new DOMRect(0, currentTop, 320, 0));
		floor.getBoundingClientRect = measure;
		// Establish groundTopDoc while nearViewport is still true, then mark off screen.
		root.dispatchEvent(new Event('scroll'));
		await tick();
		expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBe(0);
		measure.mockClear();
		onIntersect!([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);

		// Normal upper-page scroll far above the ground does not force a layout read.
		Object.defineProperty(root, 'scrollTop', { value: 400, configurable: true });
		root.dispatchEvent(new Event('scroll'));
		expect(measure).not.toHaveBeenCalled();

		// Instant scrollTo bottom jumps straight past the ground (now -1000px above viewport);
		// IO stays isIntersecting: false, yet onScroll detects the jump and updates progress to 1.
		Object.defineProperty(root, 'scrollTop', { value: 3000, configurable: true });
		currentTop = -1000;
		root.dispatchEvent(new Event('scroll'));
		await tick();
		expect(measure).toHaveBeenCalledTimes(1);
		expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBe(1);

		// Additional scrolling inside the tall footer while already at progress === 1 must not force layout reads.
		Object.defineProperty(root, 'scrollTop', { value: 2900, configurable: true });
		currentTop = -900;
		root.dispatchEvent(new Event('scroll'));
		await tick();
		expect(measure).toHaveBeenCalledTimes(1);

		// Instant jump back to top while IO stays false resets progress cleanly to 0.
		Object.defineProperty(root, 'scrollTop', { value: 0, configurable: true });
		currentTop = 2000;
		root.dispatchEvent(new Event('scroll'));
		await tick();
		expect(measure).toHaveBeenCalledTimes(2);
		expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBe(0);
	});
});

describe('ConstructionGround focus and keyboard opening', () => {
	it('skips focus-opening during pointer/mouse clicks so footer links do not shift before mouseup, while keeping keyboard/programmatic focus intact', () => {
		stubResizeObserver();
		const host = document.createElement('div');
		const footerLink = document.createElement('a');
		footerLink.href = '#privacy';
		footerLink.textContent = 'Privacy';
		const widget = document.createElement('button');
		widget.textContent = 'Widget';
		widget.addEventListener('keydown', (event) => event.stopPropagation());
		document.body.append(widget, host, footerLink);

		try {
			const view = render(ConstructionGround, { target: host });
			const floor = view.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
			expect(floor.dataset.opened).toBeUndefined();

			// Desktop pointer + mouse click sequence: focusin during active press must not snap open.
			fireEvent.pointerDown(footerLink);
			fireEvent.mouseDown(footerLink);
			fireEvent.focusIn(footerLink);
			expect(floor.dataset.opened).toBeUndefined();
			fireEvent.pointerUp(window);
			fireEvent.mouseUp(window);
			expect(floor.dataset.opened).toBeUndefined();

			// Touch compatibility sequence: pointerup fires before compatibility mousedown -> focusin.
			fireEvent.pointerDown(footerLink);
			fireEvent.pointerUp(window);
			fireEvent.mouseDown(footerLink);
			fireEvent.focusIn(footerLink);
			expect(floor.dataset.opened).toBeUndefined();
			fireEvent.mouseUp(window);

			// Window blur clears stuck pointer state, and subsequent keyboard/programmatic focus opens immediately.
			fireEvent.pointerDown(footerLink);
			fireEvent.blur(window);
			fireEvent.focusIn(footerLink);
			expect(floor.dataset.opened).toBe('true');
			expect(floor.style.getPropertyValue('--ground-progress')).toBe('1');
			view.unmount();

			// Native link drag emits pointerdown -> mousedown -> pointercancel without mouseup:
			// pointercancel must clear both flags so subsequent keyboard focus still opens.
			const dragView = render(ConstructionGround, { target: host });
			const dragFloor = dragView.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
			fireEvent.pointerDown(footerLink);
			fireEvent.mouseDown(footerLink);
			fireEvent.pointerCancel(window);
			fireEvent.focusIn(footerLink);
			expect(dragFloor.dataset.opened).toBe('true');
			dragView.unmount();

			// Right-click contextmenu without mouseup must clear both flags so subsequent focus opens.
			const menuView = render(ConstructionGround, { target: host });
			const menuFloor = menuView.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
			fireEvent.pointerDown(footerLink);
			fireEvent.mouseDown(footerLink);
			fireEvent.contextMenu(footerLink);
			fireEvent.focusIn(footerLink);
			expect(menuFloor.dataset.opened).toBe('true');
			menuView.unmount();

			// Capture-phase window keydown clears stuck pointer state even if a child stops propagation.
			const keyView = render(ConstructionGround, { target: host });
			const keyFloor = keyView.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
			fireEvent.pointerDown(footerLink);
			fireEvent.mouseDown(footerLink);
			fireEvent.keyDown(widget, { key: 'Tab' });
			fireEvent.focusIn(footerLink);
			expect(keyFloor.dataset.opened).toBe('true');
			keyView.unmount();
		} finally {
			widget.remove();
			host.remove();
			footerLink.remove();
		}
	});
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

		// macOS Cmd+ArrowDown behaves like End (opens regardless of distance, ignored inside inputs).
		const fourth = render(ConstructionGround);
		const fourthFloor = fourth.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
		fourthFloor.getBoundingClientRect = () => new DOMRect(0, 2200, 1200, 0);
		const input = document.createElement('input');
		document.body.append(input);
		try {
			fireEvent.keyDown(document, { key: 'ArrowDown' });
			expect(fourthFloor.dataset.opened).toBeUndefined();
			fireEvent.keyDown(input, { key: 'ArrowDown', metaKey: true });
			expect(fourthFloor.dataset.opened).toBeUndefined();
			fireEvent.keyDown(document, { key: 'ArrowDown', metaKey: true });
			expect(fourthFloor.dataset.opened).toBe('true');
		} finally {
			input.remove();
			fourth.unmount();
		}
	});

	it('keeps progress at 1 on short pages where collapsedScrollBottom fits within the viewport', async () => {
		stubResizeObserver();
		const root = document.createElement('div');
		Object.defineProperties(root, {
			clientHeight: { value: 900 },
			clientTop: { value: 0 },
			scrollTop: { value: 0, configurable: true },
			scrollHeight: { value: 1080, configurable: true },
		});
		root.getBoundingClientRect = () => new DOMRect(0, 0, 1200, 900);

		const view = render(ConstructionGround, { props: { revealRoot: root } });
		const floor = view.container.querySelector<HTMLElement>('[data-slot="construction-ground-floor"]')!;
		const stage = view.container.querySelector('[data-slot="construction-ground-stage"]')!;
		stage.getBoundingClientRect = () => new DOMRect(0, 0, 1200, 240);

		// Base content + footer = 840px (<= 900px viewport), so collapsedScrollBottom = 840 regardless of floor height.
		// Even with ground top near the bottom (edge = 860 > 95% * 900 = 855), the ground never collapses to 0.
		for (const [currentHeight, scrollHeight] of [
			[240, 1080],
			[120, 960],
			[0, 840],
		]) {
			Object.defineProperty(root, 'scrollHeight', { value: scrollHeight, configurable: true });
			floor.getBoundingClientRect = () => new DOMRect(0, 860, 1200, currentHeight);
			root.dispatchEvent(new Event('scroll'));
			await tick();
			expect(Number(floor.style.getPropertyValue('--ground-progress'))).toBe(1);
		}
		view.unmount();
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
});
