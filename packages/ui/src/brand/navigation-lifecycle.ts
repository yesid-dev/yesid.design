import { tick } from 'svelte';
import { resetFocusAfterNavigation, type NavigationEvent, type SiteNavigation } from './navigation.js';

/** The rendered menu's mechanics. Locale values, URLs and copy stay in the app. */
export interface NavigationMenu {
	readonly open: boolean;
	/** Includes the closing animation and its focus trap. */
	readonly active: boolean;
	close(): void;
	languageLink(): HTMLAnchorElement | null | undefined;
}

export interface NavigationLifecycleOptions {
	/** A standalone LanguageToggle's bound ref, when there is no header. Read live on navigation. */
	languageLink?: () => HTMLAnchorElement | null | undefined;
}

/** One app-layout instance, shared with its SiteHeader. Does not own scroll restoration. */
export interface NavigationLifecycle {
	/** Advances on real navigation; guards asynchronous trigger-focus restoration. */
	readonly version: number;
	/** A navigation is waiting for the menu to finish closing. */
	readonly pending: boolean;
	/** Attaches one rendered header and returns its unmount cleanup. Registers no router hooks. */
	attachMenu(menu: NavigationMenu): () => void;
	/** The header has released its focus trap after its close animation. */
	menuClosed(): void;
}

/**
 * Call once during the persistent app layout's initialization, even on routes without a header.
 * Pass router hooks; their lifetime follows that layout, not the header.
 */
export function createNavigationLifecycle(
	router: SiteNavigation,
	options: NavigationLifecycleOptions = {},
): NavigationLifecycle {
	let menu: NavigationMenu | undefined;
	let version = 0;
	let observedLink: {
		event: Event;
		localeSwitch: boolean;
		resetFocus: boolean;
	} | undefined;
	let transition: {
		version: number;
		href: string | undefined;
		event: Event | undefined;
		stage: 'loading' | 'committing';
		menu: NavigationMenu | undefined;
		keepMenu: boolean;
		resetFocus: boolean;
	} | undefined;
	const waiting = new Set<() => void>();
	const shallow = (event: NavigationEvent) => event.shallow && event.type === 'goto';

	function reconcile(event: NavigationEvent, stage: 'loading' | 'committing') {
		if (event.type !== 'link' || !event.event) {
			observedLink = undefined;
		} else if (observedLink?.event !== event.event) {
			const language = menu?.languageLink() ?? options.languageLink?.();
			const target = event.event.target;
			const localeSwitch = !!language && (target instanceof Node
				? language.contains(target)
				: event.to?.url.href === language.href);
			observedLink = {
				event: event.event,
				localeSwitch,
				resetFocus: localeSwitch && language?.getAttribute('data-sveltekit-reset') === 'false',
			};
		}
		const localeSwitch = observedLink?.localeSwitch ?? false;
		return transition = {
			version: ++version,
			href: event.to?.url.href,
			event: event.event,
			stage,
			menu,
			keepMenu: localeSwitch && !!menu?.open,
			resetFocus: observedLink?.resetFocus ?? false,
		};
	}

	function menuClosed() {
		for (const resolve of waiting) resolve();
		waiting.clear();
	}

	router.beforeNavigate((event) => {
		if (shallow(event)) return;
		if (!reconcile(event, 'loading').keepMenu) menu?.close();
	});

	router.onNavigate((event) => {
		if (shallow(event)) return;
		const current = reconcile(event, 'committing');
		// Decide menu continuity before creating any reset callback. No component hook-order rule.
		if (current.keepMenu) return;
		// Loading can outlast the first close, allowing the reader to reopen the menu.
		// Re-close it before waiting, or the focus trap can block this navigation forever.
		menu?.close();
		// Eventless commits use ordinary page focus even if the triggering link disabled Kit's reset.
		// A programmatic goto is never unknown: the router already applies the focus its caller asked for.
		const fallback = !event.event && event.type !== 'goto';
		const reset = current.resetFocus || fallback ? resetFocusAfterNavigation() : undefined;
		const after = reset ? () => { if (version === current.version) reset(); } : undefined;
		if (menu?.active) return new Promise<void>((resolve) => waiting.add(resolve)).then(() => after);
		return after;
	});

	router.afterNavigate(async (event) => {
		if (shallow(event)) return;
		const current = transition;
		if (!current || current.version !== version || current.stage !== 'committing' || current.href !== event.to?.url.href) return;
		transition = undefined;
		if (!event.event || event.event !== current.event) {
			observedLink = undefined;
			menu?.close();
			return;
		}
		if (observedLink?.event === current.event) observedLink = undefined;
		if (!current.keepMenu) return;
		await tick();
		if (version !== current.version || menu !== current.menu || !menu?.open) return;
		menu.languageLink()?.focus({ preventScroll: true });
	});

	return {
		get version() { return version; },
		get pending() { return waiting.size > 0; },
		attachMenu(next) {
			if (menu) throw new Error('A navigation lifecycle can attach only one SiteHeader at a time');
			menu = next;
			return () => {
				if (menu !== next) return;
				menu = undefined;
				menuClosed();
			};
		},
		menuClosed,
	};
}
