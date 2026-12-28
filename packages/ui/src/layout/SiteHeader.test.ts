import { fireEvent, render, within } from '@testing-library/svelte';
import { tick } from 'svelte';
import Map from '@lucide/svelte/icons/map';
import { afterEach, describe, expect, it, vi } from 'vitest';

const motion = vi.hoisted(() => ({ reduced: true }));
vi.mock('@yesid/motion/stores/reducedMotion', async (original) => ({
	...(await original<object>()),
	isPrefersReducedMotion: () => motion.reduced,
}));

import SiteHeader, { type SiteHeaderProps } from './SiteHeader.svelte';
import { mountLifecycle } from '../brand/test-fixtures/mount-lifecycle.js';
import { fakeRouter, linkNavigation as link } from '../brand/test-fixtures/fake-router.js';

const LABELS = { openMenu: 'Open menu', closeMenu: 'Close menu', menu: 'Site menu', theme: 'Dark theme', menuFooter: 'All destinations', skipToContent: 'Jump to the page' };
const NAMES = { en: 'English', fr: 'Français' };

function setup(overrides: Partial<SiteHeaderProps> = {}) {
	const hooks = fakeRouter();
	const navigation = mountLifecycle(hooks.router).lifecycle;
	const view = render(SiteHeader, {
		props: {
			navigation,
			home: '/',
			links: [{ href: '/a', label: 'A', current: true }],
			menuItems: [
				{ href: '/a', label: 'A', subtitle: 'First', current: true },
				{ href: 'https://example.com', label: 'Out', external: true },
			],
			labels: LABELS,
			language: { locale: 'en', locales: ['en', 'fr'], href: (next: string) => `/${next}`, label: 'Language', names: NAMES },
			...overrides,
		},
	});
	const toggle = view.getByRole('button', { name: 'Open menu' });
	const menu = () => view.queryByRole('navigation', { name: 'Site menu' });
	return { ...view, hooks, navigation, toggle, menu, open: () => fireEvent.click(toggle) };
}

afterEach(() => {
	motion.reduced = true;
	vi.useRealTimers();
	window.localStorage?.removeItem('yesid:site-header-menu-groups');
});

describe('SiteHeader', () => {
	it('names groups with visible headings and preserves item order, preferring groups over flat items', async () => {
		const view = setup({ menuGroups: [
			{ label: 'Explore routes', items: [{ href: '/one', label: 'One' }, { href: '/two', label: 'Two' }] },
			{ label: 'Get help', items: [{ href: '/three', label: 'Three' }] },
		] });
		await view.open();
		const nav = within(view.menu()!);
		expect(view.getByRole('heading', { name: LABELS.menu, level: 2 })).toBeInTheDocument();
		expect(nav.getAllByRole('heading', { level: 3 })).toHaveLength(2);
		const items = nav.getAllByRole('link');
		expect(items.map(node => node.style.getPropertyValue('--item-index'))).toEqual(['0', '1', '2']);
		expect(items.map(node => Boolean(node.querySelector('.menu-line')))).toEqual([true, false, false]);
		expect(nav.getAllByRole('heading').map(node => node.textContent)).toEqual(['Explore routes', 'Get help']);
		expect(within(nav.getByRole('list', { name: 'Explore routes' })).getAllByRole('link').map(node => node.textContent?.trim())).toEqual(['One', 'Two']);
		expect(nav.getAllByRole('link').map(node => node.getAttribute('href'))).toEqual(['/one', '/two', '/three']);
	});
	it('sends the referrer only from the external menu items that ask for it', async () => {
		const view = setup({ menuItems: [
			{ href: '/a', label: 'A', sendReferrer: true },
			{ href: 'https://example.com', label: 'Out', external: true },
			{ href: 'https://example.org', label: 'House', external: true, sendReferrer: true },
		] });
		await view.open();
		const items = within(view.menu()!).getAllByRole('link');
		expect(items.map((item) => [item.getAttribute('target'), item.getAttribute('rel')])).toEqual([
			[null, null],
			['_blank', 'noopener noreferrer'],
			['_blank', 'noopener'],
		]);
	});
	it('keeps flat menus flat and pairs each group heading with its own list in one cell', async () => {
		const flat = setup();
		await flat.open();
		const flatNav = flat.menu()!;
		expect(flatNav.classList.contains('menu-content-grouped')).toBe(false);
		expect(flatNav.querySelector('[data-slot="menu-group"]')).toBeNull();
		flat.unmount();

		const groups = [
			{ label: 'Explore routes', items: [{ href: '/one', label: 'One' }] },
			{ label: 'Read the listing', items: [{ href: '/two', label: 'Two' }] },
			{ label: 'Empty group', items: [] },
			{ label: 'Get help', items: [{ href: '/three', label: 'Three' }] },
		];
		const view = setup({ menuGroups: groups });
		await view.open();
		const nav = view.menu()!;
		expect(nav.classList.contains('menu-content-grouped')).toBe(true);
		const cells = [...nav.querySelectorAll<HTMLElement>('[data-slot="menu-group"]')];
		expect(cells).toHaveLength(4);
		for (const [index, cell] of cells.entries()) {
			const heading = cell.querySelector('h3')!;
			const list = cell.querySelector('ul')!;
			expect(heading.textContent).toBe(groups[index]!.label);
			expect(heading.nextElementSibling).toBe(list);
			expect(list.getAttribute('aria-labelledby')).toBe(heading.id);
			expect(list.querySelectorAll('li')).toHaveLength(groups[index]!.items.length);
		}
		expect([...nav.querySelectorAll('.menu-item')].map((node) => node.getAttribute('href'))).toEqual([
			'/one',
			'/two',
			'/three',
		]);
	});

	it('collapses marked groups on mobile viewports starting closed even for the current route, and keeps desktop groups open', async () => {
		const originalMatchMedia = window.matchMedia;
		let mobileMatches = true;
		const listeners = new Set<(event: MediaQueryListEvent) => void>();
		vi.stubGlobal('matchMedia', (query: string) => ({
			matches: query === '(max-width: 767px)' ? mobileMatches : false,
			media: query,
			onchange: null,
			addEventListener: (_: string, cb: (event: MediaQueryListEvent) => void) => {
				if (query === '(max-width: 767px)') listeners.add(cb);
			},
			removeEventListener: (_: string, cb: (event: MediaQueryListEvent) => void) => {
				listeners.delete(cb);
			},
			addListener() {},
			removeListener() {},
			dispatchEvent: () => false,
		}));
		try {
			const view = setup({
				menuGroups: [
					{ label: 'Explore', items: [{ href: '/about', label: 'About' }] },
					{ label: 'Services', mobileCollapse: 'collapsed', items: [{ href: '/services/web', label: 'Web' }] },
					{ label: 'Client projects', mobileCollapse: 'collapsed', items: [{ href: '/projects/arona', label: 'Arona', current: true }] },
					{ label: 'My projects', mobileCollapse: 'expanded', items: [{ href: '/projects/transit', label: 'Transit' }] },
				],
			});
			await view.open();
			const nav = within(view.menu()!);

			// Non-collapsible group stays a plain heading + visible list.
			expect(nav.queryByRole('button', { name: /Explore/ })).toBeNull();
			expect(nav.getByRole('link', { name: 'About' }).closest('ul')!.hidden).toBe(false);

			// Collapsed group starts closed (inert panel) and opens on click.
			const servicesBtn = nav.getByRole('button', { name: /Services/ });
			expect(servicesBtn.getAttribute('aria-expanded')).toBe('false');
			expect(servicesBtn.querySelector('svg')).not.toBeNull();
			const servicesPanel = view.menu()!.querySelector<HTMLElement>(`#${servicesBtn.getAttribute('aria-controls')}`)!;
			expect(servicesPanel.dataset.open).toBe('false');
			expect(servicesPanel.hasAttribute('inert')).toBe(true);
			await fireEvent.click(servicesBtn);
			expect(servicesBtn.getAttribute('aria-expanded')).toBe('true');
			expect(servicesPanel.dataset.open).toBe('true');
			expect(servicesPanel.hasAttribute('inert')).toBe(false);

			// Collapsed group containing the current route auto-opens on mobile.
			const clientBtn = nav.getByRole('button', { name: /Client projects/ });
			expect(clientBtn.getAttribute('aria-expanded')).toBe('true');
			expect(clientBtn.getAttribute('data-has-current')).toBe('true');

			// Expanded group starts open and collapses on click.
			const ownBtn = nav.getByRole('button', { name: /My projects/ });
			expect(ownBtn.getAttribute('aria-expanded')).toBe('true');
			await fireEvent.click(ownBtn);
			expect(ownBtn.getAttribute('aria-expanded')).toBe('false');

			// Crossing to desktop removes disclosure buttons and exposes every group open.
			mobileMatches = false;
			for (const cb of listeners) cb({ matches: false } as MediaQueryListEvent);
			await tick();
			expect(nav.queryByRole('button', { name: /Services/ })).toBeNull();
			expect(nav.queryByRole('button', { name: /My projects/ })).toBeNull();
			expect(nav.getAllByRole('link')).toHaveLength(4);
		} finally {
			vi.stubGlobal('matchMedia', originalMatchMedia);
		}
	});
	it('persists mobile group open/closed state across close, remount, and locale label changes', async () => {
		const originalMatchMedia = window.matchMedia;
		vi.stubGlobal('matchMedia', (query: string) => ({
			matches: query === '(max-width: 767px)',
			media: query,
			onchange: null,
			addEventListener() {},
			removeEventListener() {},
			addListener() {},
			removeListener() {},
			dispatchEvent: () => false,
		}));
		try {
			const groupsEn = [
				{ id: 'now', label: 'Now', mobileCollapse: 'expanded' as const, items: [{ href: '/', label: 'Overview' }] },
				{ id: 'explore', label: 'Explore', mobileCollapse: 'collapsed' as const, items: [{ href: '/lines', label: 'Lines' }] },
				{ id: 'reports', label: 'Rankings and reports', mobileCollapse: 'collapsed' as const, items: [{ href: '/alerts', label: 'Alerts', current: true }] },
			];
			const first = setup({ menuGroups: groupsEn });
			await first.open();
			let nav = within(first.menu()!);
			expect(nav.getByRole('button', { name: /Now/ }).getAttribute('aria-expanded')).toBe('true');
			expect(nav.getByRole('button', { name: /Explore/ }).getAttribute('aria-expanded')).toBe('false');
			expect(nav.getByRole('button', { name: /Rankings and reports/ }).getAttribute('aria-expanded')).toBe('true');

			// Collapse the default-expanded group, expand a collapsed group, and collapse the active group.
			await fireEvent.click(nav.getByRole('button', { name: /Now/ }));
			await fireEvent.click(nav.getByRole('button', { name: /Explore/ }));
			await fireEvent.click(nav.getByRole('button', { name: /Rankings and reports/ }));

			// Close and reopen within the same instance.
			await fireEvent.click(first.getByRole('button', { name: 'Close menu' }));
			expect(first.menu()).toBeNull();
			await first.open();
			nav = within(first.menu()!);
			expect(nav.getByRole('button', { name: /Now/ }).getAttribute('aria-expanded')).toBe('false');
			expect(nav.getByRole('button', { name: /Explore/ }).getAttribute('aria-expanded')).toBe('true');
			expect(nav.getByRole('button', { name: /Rankings and reports/ }).getAttribute('aria-expanded')).toBe('false');
			first.unmount();

			// Remount with localized labels sharing the same group ids (simulating a locale reload).
			const groupsFr = [
				{ id: 'now', label: 'Maintenant', mobileCollapse: 'expanded' as const, items: [{ href: '/fr', label: 'Aperçu' }] },
				{ id: 'explore', label: 'Explorer', mobileCollapse: 'collapsed' as const, items: [{ href: '/fr/lines', label: 'Lignes' }] },
				{ id: 'reports', label: 'Classements et rapports', mobileCollapse: 'collapsed' as const, items: [{ href: '/fr/alerts', label: 'Avis', current: true }] },
			];
			const second = setup({ menuGroups: groupsFr });
			await second.open();
			nav = within(second.menu()!);
			expect(nav.getByRole('button', { name: /Maintenant/ }).getAttribute('aria-expanded')).toBe('false');
			expect(nav.getByRole('button', { name: /Explorer/ }).getAttribute('aria-expanded')).toBe('true');
			expect(nav.getByRole('button', { name: /Classements et rapports/ }).getAttribute('aria-expanded')).toBe('false');
		} finally {
			vi.stubGlobal('matchMedia', originalMatchMedia);
		}
	});
	it('keeps the flat menu as direct links without group headings or lists', async () => {
		const view = setup();
		await view.open();
		expect(within(view.menu()!).queryByRole('heading')).toBeNull();
		expect(within(view.menu()!).queryByRole('list')).toBeNull();
		expect([...view.menu()!.children].map(node => node.tagName)).toEqual(['A', 'A']);
	});

	it('menu items show their icon, and items without one keep the stop', async () => {
		const { menu, open } = setup({ menuItems: [
			{ href: '/a', label: 'A', icon: Map },
			{ href: '/b', label: 'B', iconSrc: 'https://example.com/favicon.svg', icon: Map },
			{ href: 'https://example.com', label: 'Out', external: true },
		] });
		await open();
		expect(within(menu()!).getByRole('link', { name: 'A' }).querySelector('svg')).not.toBeNull();
		const imgLink = within(menu()!).getByRole('link', { name: 'B' });
		const img = imgLink.querySelector('img');
		expect(img).not.toBeNull();
		expect(img!.getAttribute('src')).toBe('https://example.com/favicon.svg');
		await fireEvent.error(img!);
		await tick();
		expect(imgLink.querySelector('img')).toBeNull();
		expect(imgLink.querySelector('svg')).not.toBeNull();
		expect(within(menu()!).getByRole('link', { name: 'Out' }).querySelector('svg')).toBeNull();
	});

	it('renders consumer footer copy and hides it when explicitly empty', async () => {
		const view = setup();
		await view.open();
		expect(view.getByText(LABELS.menuFooter)).toBeTruthy();
		await view.rerender({ labels: { ...LABELS, menuFooter: '' } });
		expect(view.queryByText(LABELS.menuFooter)).toBeNull();
	});

	it('starts with the consumer-named skip link before the banner', () => {
		const view = setup();
		const skip = view.getAllByRole('link')[0]!;
		const banner = view.getByRole('banner');
		expect(skip.getAttribute('href')).toBe('#main');
		expect(skip.textContent!.trim()).toBe(LABELS.skipToContent);
		expect(skip.compareDocumentPosition(banner) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(banner.contains(view.toggle)).toBe(true);
	});

	it('opens the menu from the toggle and closes it from a menu link', async () => {
		const { toggle, menu, open } = setup();
		expect(menu()).toBeNull();
		await open();
		expect(toggle.getAttribute('aria-expanded')).toBe('true');
		expect(toggle.getAttribute('aria-label')).toBe('Close menu');
		const items = within(menu()!).getAllByRole('link');
		expect(items[0]!.getAttribute('aria-current')).toBe('page');
		expect(items[1]!.getAttribute('target')).toBe('_blank');

		await fireEvent.click(items[0]!);
		await tick();
		expect(menu()).toBeNull();
		expect(toggle.getAttribute('aria-expanded')).toBe('false');
	});

	it('closes for a navigation but stays open for its own language switch', async () => {
		const { hooks, menu, open, getByRole } = setup();
		await open();
		hooks.before(await hooks.click(getByRole('link', { name: 'Language: Français (EN FR)' })));
		await tick();
		expect(menu()).not.toBeNull();

		hooks.before!(link('/elsewhere'));
		await tick();
		expect(menu()).toBeNull();
	});

	it('holds a navigation until the menu has finished closing', async () => {
		motion.reduced = false;
		vi.useFakeTimers();
		const { hooks, open } = setup();
		await open();

		let landed = false;
		hooks.before(link('/elsewhere'));
		const held = hooks.on(link('/elsewhere'));
		void Promise.resolve(held).then(() => (landed = true));
		// No transitionend in the test DOM, so the 500ms fallback finishes the close.
		await vi.advanceTimersByTimeAsync(400);
		expect(landed).toBe(false);
		await vi.advanceTimersByTimeAsync(200);
		expect(landed).toBe(true);
	});

	it('re-closes a menu reopened after the first close completes during a slow loader', async () => {
		motion.reduced = false;
		vi.useFakeTimers();
		const view = setup();
		await view.open();
		const event = link('/slow');
		view.hooks.before(event);
		await tick();
		await vi.advanceTimersByTimeAsync(600);
		expect(view.menu()).toBeNull();
		await view.open();
		expect(view.menu()).not.toBeNull();
		const held = view.hooks.on(event);
		await tick();
		expect(view.toggle.getAttribute('aria-expanded')).toBe('false');
		expect(view.navigation.pending).toBe(true);
		await vi.advanceTimersByTimeAsync(600);
		await held;
		expect(view.navigation.pending).toBe(false);
		expect(view.menu()).toBeNull();
	});

	it.each(['Escape', 'toggle'])('uses the bound language link without test IDs and restores %s focus after a preserved switch', async (dismiss) => {
		const view = setup({ language: {
			locale: 'en', locales: ['en', 'fr'], href: (next) => `/${next}`,
			label: 'Language', names: NAMES, preserveState: true,
		} });
		const language = view.getByRole('link', { name: 'Language: Français (EN FR)' });
		language.removeAttribute('data-testid');
		await view.open();
		const event = await view.hooks.click(language);
		view.hooks.before(event);
		expect(view.hooks.on(event)).toBeUndefined();
		await view.rerender({ language: {
			locale: 'fr', locales: ['en', 'fr'], href: (next) => `/${next}`,
			label: 'Langue', names: NAMES, preserveState: true,
		} });
		await view.hooks.after(event);
		expect(document.activeElement).toBe(language);
		expect(language.getAttribute('href')).toBe('/en');
		if (dismiss === 'Escape') await fireEvent.keyDown(language, { key: 'Escape' });
		else await fireEvent.click(view.toggle);
		await tick();
		expect(view.menu()).toBeNull();
		expect(document.activeElement).toBe(view.toggle);
	});

	it('does not restore menu-trigger focus over an ordinary navigation', async () => {
		const view = setup();
		await view.open();
		const focus = vi.spyOn(view.toggle, 'focus');
		const event = link('/elsewhere');
		view.hooks.before(event);
		await view.hooks.on(event);
		await tick();
		expect(view.menu()).toBeNull();
		expect(focus).not.toHaveBeenCalled();
	});

	it('hides the compact network switcher on downward scroll and reveals it on upward scroll, top, focus, or open popup', async () => {
		const { createRawSnippet } = await import('svelte');
		let scrollY = 0;
		const scrollDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY');
		Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
		const scrollToY = async (next: number) => {
			scrollY = next;
			window.dispatchEvent(new Event('scroll'));
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
			await tick();
		};
		try {
			const view = setup({
				network: createRawSnippet(() => ({
					render: () => '<button type="button" data-slot="network-picker" aria-expanded="false">MTL</button>',
				})),
			});
			const network = view.container.querySelector<HTMLElement>('[data-slot="site-header-network"]')!;
			const picker = view.getByRole('button', { name: 'MTL' });
			expect(network.dataset.networkHidden).toBeUndefined();

			// Inline beside the links it never hides.
			await scrollToY(200);
			expect(network.dataset.networkHidden).toBeUndefined();
			await scrollToY(0);
			// Below the pill on compact widths it follows the scroll direction.
			network.toggleAttribute('data-network-below', true);

			// Visible near top (<= 48px) and below hide threshold (<= 64px).
			await scrollToY(40);
			expect(network.dataset.networkHidden).toBeUndefined();
			await scrollToY(60);
			expect(network.dataset.networkHidden).toBeUndefined();

			// Downward scroll crossing y > 64 and accumulated delta >= 24 hides it.
			await scrollToY(100);
			expect(network.dataset.networkHidden).toBe('true');

			// Any upward scroll >= 6px reveals it.
			await scrollToY(92);
			expect(network.dataset.networkHidden).toBeUndefined();

			// Downward scroll >= 24px hides it again.
			await scrollToY(120);
			expect(network.dataset.networkHidden).toBe('true');

			// Focus inside the network slot reveals it.
			await fireEvent.focusIn(picker);
			await tick();
			expect(network.dataset.networkHidden).toBeUndefined();

			// Open picker (aria-expanded="true") keeps it visible even on downward scroll.
			picker.setAttribute('aria-expanded', 'true');
			await scrollToY(240);
			expect(network.dataset.networkHidden).toBeUndefined();

			// Closing the picker allows downward scroll to hide it again.
			picker.setAttribute('aria-expanded', 'false');
			await scrollToY(300);
			expect(network.dataset.networkHidden).toBe('true');

			// Returning near top (<= 48px) reveals it.
			await scrollToY(30);
			expect(network.dataset.networkHidden).toBeUndefined();
		} finally {
			if (scrollDescriptor) Object.defineProperty(window, 'scrollY', scrollDescriptor);
		}
	});

	it('clamps bottom overscroll bounce so rebounding at the footer does not reveal the network switcher', async () => {
		const { createRawSnippet } = await import('svelte');
		let scrollY = 0;
		const scrollDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY');
		const heightDescriptor = Object.getOwnPropertyDescriptor(document.documentElement, 'scrollHeight');
		const clientDescriptor = Object.getOwnPropertyDescriptor(document.documentElement, 'clientHeight');
		Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
		Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => 1600 });
		Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, get: () => 800 });
		const scrollToY = async (next: number) => {
			scrollY = next;
			window.dispatchEvent(new Event('scroll'));
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
			await tick();
		};
		try {
			const view = setup({
				network: createRawSnippet(() => ({
					render: () => '<button type="button" data-slot="network-picker" aria-expanded="false">MTL</button>',
				})),
			});
			const network = view.container.querySelector<HTMLElement>('[data-slot="site-header-network"]')!;
			network.toggleAttribute('data-network-below', true);
			await scrollToY(400);
			expect(network.dataset.networkHidden).toBe('true');

			// Reaching max scroll (800), bouncing past bottom (840), and rebounding back to 800 stays hidden.
			await scrollToY(800);
			await scrollToY(840);
			await scrollToY(800);
			expect(network.dataset.networkHidden).toBe('true');

			// Genuine upward scroll above max scroll reveals it.
			await scrollToY(790);
			expect(network.dataset.networkHidden).toBeUndefined();
		} finally {
			if (scrollDescriptor) Object.defineProperty(window, 'scrollY', scrollDescriptor);
			if (heightDescriptor) Object.defineProperty(document.documentElement, 'scrollHeight', heightDescriptor);
			else delete (document.documentElement as unknown as Record<string, unknown>).scrollHeight;
			if (clientDescriptor) Object.defineProperty(document.documentElement, 'clientHeight', clientDescriptor);
			else delete (document.documentElement as unknown as Record<string, unknown>).clientHeight;
		}
	});

	it('syncs the menu ink stroke on themechange and ignores inline style mutations on documentElement', async () => {
		let primary = '#ff6b00';
		const originalGetComputedStyle = window.getComputedStyle;
		const rootStyleReads = vi.fn(() => primary);
		const computedSpy = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
			if (element === document.documentElement) {
				const base = originalGetComputedStyle(element, pseudo);
				return new Proxy(base, {
					get(target, prop, receiver) {
						if (prop === 'getPropertyValue') {
							return (name: string) => (name === '--primary' ? rootStyleReads() : target.getPropertyValue(name));
						}
						const value = Reflect.get(target, prop, receiver);
						return typeof value === 'function' ? value.bind(target) : value;
					},
				});
			}
			return originalGetComputedStyle(element, pseudo);
		});
		try {
			const view = setup();
			await view.open();
			await tick();
			const overlay = view.container.querySelector<HTMLElement>('.menu-overlay')!;
			expect(overlay.style.getPropertyValue('--menu-ink-stroke')).toContain(encodeURIComponent('#ff6b00'));
			const readsAfterOpen = rootStyleReads.mock.calls.length;

			// Writing CSS vars to <html> style must not re-trigger getComputedStyle.
			document.documentElement.style.setProperty('--chrome-clearance-top', '80px');
			await Promise.resolve();
			await tick();
			expect(rootStyleReads.mock.calls.length).toBe(readsAfterOpen);

			// Dispatching themechange refreshes the ink stroke with the updated --primary color.
			primary = '#c2410c';
			document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: 'light' } }));
			await tick();
			expect(overlay.style.getPropertyValue('--menu-ink-stroke')).toContain(encodeURIComponent('#c2410c'));
		} finally {
			document.documentElement.style.removeProperty('--chrome-clearance-top');
			computedSpy.mockRestore();
		}
	});
});
