<!--
  Internal SiteHeader menu session: dialog, full-screen metro overlay, mobile collapsible groups,
  pre-hydration fallback popover handoff, close animation, and focus management. Keeps the header
  pill mounted inside Dialog.Content so it stays reachable and focus-trapped above the open menu.
-->
<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	export interface SiteHeaderMenuTrigger {
		readonly props: Pick<
			HTMLButtonAttributes,
			'aria-label' | 'aria-expanded' | 'popovertarget' | 'aria-controls' | 'onclick'
		>;
		bind: (node: HTMLButtonElement) => { destroy(): void };
	}
</script>

<script lang="ts">
	import { onDestroy, onMount, tick, type Snippet } from 'svelte';
	import { Dialog } from 'bits-ui';
	import { isPrefersReducedMotion } from '@yesid/motion/stores/reducedMotion';
	import ChevronToggle from '../brand/ChevronToggle.svelte';
	import type { NavigationLifecycle } from '../brand/navigation-lifecycle.js';
	import type { SiteHeaderLabels, SiteHeaderMenuGroup, SiteHeaderMenuItem } from './SiteHeader.svelte';

	interface SiteHeaderMenuProps {
		navigation: NavigationLifecycle;
		menuItems: readonly SiteHeaderMenuItem[];
		menuGroups?: readonly SiteHeaderMenuGroup[];
		labels: Pick<SiteHeaderLabels, 'openMenu' | 'closeMenu' | 'menu' | 'menuFooter'>;
		languageLink?: HTMLAnchorElement | null;
		children: Snippet<[active: boolean, trigger?: SiteHeaderMenuTrigger]>;
	}

	interface PendingFocusTarget {
		href: string;
		group?: string;
	}

	let {
		navigation,
		menuItems,
		menuGroups,
		labels,
		languageLink = null,
		children,
	}: SiteHeaderMenuProps = $props();

	const contentId = $props.id();
	const hasMenu = $derived(menuGroups !== undefined
		? menuGroups.some((group) => group.items.length > 0) : menuItems.length > 0);
	const indexedGroups = $derived.by(() => {
		let offset = 0;
		return menuGroups?.map((group) => {
			const indexed = { ...group, offset };
			offset += group.items.length;
			return indexed;
		});
	});

	let hydrated = $state(false);
	let menuOpen = $state(false);
	// True while the menu is visible, including its close animation; the pill's compact state follows this.
	let active = $state(false);
	let closing = $state(false);
	let dismissVersion = 0;
	let pendingFocus: PendingFocusTarget | undefined;

	let menuToggle: HTMLButtonElement | undefined;
	let overlay = $state<HTMLElement>();
	let fallbackMenu = $state<HTMLDivElement>();

	const MENU_GROUPS_STORAGE_KEY = 'yesid:site-header-menu-groups';

	let mobileMenu = $state(false);
	let mobileGroupOpen = $state<Record<string, boolean>>({});
	let failedIcons = $state<Record<string, boolean>>({});
	let inkStrokeUrl = $state('');

	function groupStorageKey(group: SiteHeaderMenuGroup): string {
		return group.id ?? group.label;
	}

	function readStoredMenuGroups(): Record<string, boolean> {
		if (typeof window === 'undefined') return {};
		try {
			const raw = window.localStorage.getItem(MENU_GROUPS_STORAGE_KEY);
			if (!raw) return {};
			const parsed: unknown = JSON.parse(raw);
			if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
			const stored: Record<string, boolean> = {};
			for (const [key, value] of Object.entries(parsed)) {
				if (typeof value === 'boolean') stored[key] = value;
			}
			return stored;
		} catch {
			return {};
		}
	}

	function writeStoredMenuGroups(state: Record<string, boolean>): void {
		if (typeof window === 'undefined') return;
		try {
			window.localStorage.setItem(MENU_GROUPS_STORAGE_KEY, JSON.stringify(state));
		} catch {
			// Ignore unavailable or quota-limited storage and keep in-memory state.
		}
	}

	function isCollapsibleGroup(group: SiteHeaderMenuGroup): boolean {
		return group.mobileCollapse !== undefined && group.items.length > 0;
	}

	function groupStartsOpen(group: SiteHeaderMenuGroup): boolean {
		return group.mobileCollapse === 'expanded' || group.items.some((item) => item.current);
	}

	function isMobileGroupOpen(group: SiteHeaderMenuGroup): boolean {
		return mobileGroupOpen[groupStorageKey(group)] ?? groupStartsOpen(group);
	}

	function toggleMobileGroup(group: SiteHeaderMenuGroup): void {
		const next = { ...mobileGroupOpen, [groupStorageKey(group)]: !isMobileGroupOpen(group) };
		mobileGroupOpen = next;
		writeStoredMenuGroups(next);
	}

	function bindTrigger(node: HTMLButtonElement) {
		menuToggle = node;
		return {
			destroy() {
				if (menuToggle === node) menuToggle = undefined;
			},
		};
	}

	const trigger = $derived<SiteHeaderMenuTrigger | undefined>(hasMenu ? {
		props: {
			'aria-label': active ? labels.closeMenu : labels.openMenu,
			'aria-expanded': hydrated ? menuOpen : undefined,
			popovertarget: hydrated ? undefined : `${contentId}-fallback`,
			'aria-controls': hydrated ? contentId : `${contentId}-fallback`,
			onclick: hydrated ? toggleMenu : undefined,
		},
		bind: bindTrigger,
	} : undefined);

	function captureFallbackSession(popover: HTMLDivElement): void {
		const focused = popover.ownerDocument.activeElement;
		if (focused instanceof HTMLAnchorElement && popover.contains(focused)) {
			const href = focused.getAttribute('href');
			if (href !== null) {
				const group = focused.closest<HTMLElement>('[data-menu-group]')?.dataset.menuGroup;
				pendingFocus = { href, group };
			}
		}
		const openGroups: Record<string, boolean> = {};
		const groupsByKey = new Map((menuGroups ?? []).map((group) => [groupStorageKey(group), group]));
		for (const details of popover.querySelectorAll<HTMLDetailsElement>('details.fallback-menu-group')) {
			const key = details.dataset.menuGroupKey ?? details.dataset.menuGroup;
			if (key === undefined) continue;
			const group = groupsByKey.get(key);
			if (!group || details.open !== groupStartsOpen(group)) {
				openGroups[key] = details.open;
			}
		}
		if (pendingFocus?.group !== undefined) {
			const focusedGroup = (menuGroups ?? []).find((group) => group.label === pendingFocus?.group);
			openGroups[focusedGroup ? groupStorageKey(focusedGroup) : pendingFocus.group] = true;
		}
		if (Object.keys(openGroups).length > 0) {
			const next = { ...mobileGroupOpen, ...openGroups };
			mobileGroupOpen = next;
			writeStoredMenuGroups(next);
		}
		popover.hidePopover();
		dismissVersion = navigation.version;
		menuOpen = active = true;
	}

	onMount(() => {
		const mobileQuery = window.matchMedia('(max-width: 767px)');
		mobileMenu = mobileQuery.matches;
		const onMobileChange = (event: MediaQueryListEvent) => {
			mobileMenu = event.matches;
		};
		mobileQuery.addEventListener('change', onMobileChange);

		mobileGroupOpen = readStoredMenuGroups();

		if (typeof fallbackMenu?.hidePopover === 'function' && fallbackMenu.matches(':popover-open')) {
			captureFallbackSession(fallbackMenu);
		}
		hydrated = true;

		return () => mobileQuery.removeEventListener('change', onMobileChange);
	});

	function toggleMenu() {
		if (navigation.pending) return;
		dismissVersion = navigation.version;
		menuOpen = !menuOpen;
		if (menuOpen) active = true;
	}

	// svelte-ignore state_referenced_locally
	onDestroy(navigation.attachMenu({
		get open() { return menuOpen; },
		get active() { return active; },
		close: () => { menuOpen = false; },
		languageLink: () => languageLink,
	}));

	$effect(() => {
		if (!active) navigation.menuClosed();
	});

	$effect(() => {
		if (menuOpen) {
			active = true;
			closing = false;
		} else if (active && !closing) {
			closing = true;
			if (isPrefersReducedMotion()) finishClose();
		}
	});

	// Close anyway if transitionend never fires.
	$effect(() => {
		if (!closing) return;
		const timer = setTimeout(finishClose, 500);
		return () => clearTimeout(timer);
	});

	function finishClose() {
		if (!active || menuOpen || !closing) return;
		active = false;
		closing = false;
	}

	function close() {
		if (menuOpen) dismissVersion = navigation.version;
		menuOpen = false;
	}

	async function restoreTrigger(event: Event) {
		event.preventDefault();
		const version = dismissVersion;
		await tick();
		if (!active && !menuOpen && version === navigation.version) menuToggle?.focus({ preventScroll: true });
	}

	function findMenuLink(target: PendingFocusTarget): HTMLAnchorElement | undefined {
		const links = Array.from(overlay?.querySelectorAll<HTMLAnchorElement>('a.menu-item') ?? []);
		return links.find((link) =>
			link.getAttribute('href') === target.href
			&& link.closest<HTMLElement>('[data-slot="menu-group"]')?.dataset.menuGroup === target.group,
		) ?? links.find((link) => link.getAttribute('href') === target.href);
	}

	async function focusMenu(event: Event) {
		event.preventDefault();
		const target = pendingFocus;
		pendingFocus = undefined;
		if (target) {
			await tick();
			if (!menuOpen) return;
			const link = findMenuLink(target);
			if (link) {
				link.focus();
				if (link.ownerDocument.activeElement === link) return;
			}
		}
		menuToggle?.focus({ preventScroll: true });
	}

	// Keep the SVG data URI underline in sync with theme/class changes without observing inline style
	// mutations on <html> (so CSS variable updates on the root never force getComputedStyle).
	$effect(() => {
		if (!active) return;
		let lastColor = '';
		const syncInk = () => {
			const color = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
			if (!color || color === lastColor) return;
			lastColor = color;
			const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 8" preserveAspectRatio="none"><path d="M1.5 4.6C60 3.4 120 3.5 190 4.3S310 5.4 400 4.5S520 3 610 3.8S760 5.3 850 4.6S960 3.4 998.5 3.9" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
			inkStrokeUrl = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
		};
		syncInk();
		const observer = new MutationObserver(syncInk);
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
		document.addEventListener('themechange', syncInk);
		return () => {
			observer.disconnect();
			document.removeEventListener('themechange', syncInk);
		};
	});
</script>

{#snippet fallbackItems(items: readonly SiteHeaderMenuItem[], heading?: string, groupLabel?: string)}
	<ul aria-labelledby={heading} data-menu-group={groupLabel}>
		{#each items as item (item.href)}
			<li>
				<a
					href={item.href}
					target={item.external ? '_blank' : undefined}
					rel={item.external ? (item.sendReferrer ? 'noopener' : 'noopener noreferrer') : undefined}
					aria-label={item.ariaLabel}
					aria-current={item.current ? 'page' : undefined}
				>{item.label}</a>
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet menuItem(item: SiteHeaderMenuItem, i: number, items: readonly SiteHeaderMenuItem[], offset = 0)}
	<a
		href={item.href}
		target={item.external ? '_blank' : undefined}
		rel={item.external ? (item.sendReferrer ? 'noopener' : 'noopener noreferrer') : undefined}
		aria-label={item.ariaLabel}
		class="menu-item"
		class:menu-item-active={item.current}
		aria-current={item.current ? 'page' : undefined}
		onclick={close}
		style="--item-index: {offset + i}"
	>
		{#if item.iconSrc && !failedIcons[item.iconSrc]}
			<img
				src={item.iconSrc}
				alt=""
				aria-hidden="true"
				class="menu-icon menu-icon-image"
				width="24"
				height="24"
				decoding="async"
				onerror={() => {
					if (item.iconSrc) failedIcons = { ...failedIcons, [item.iconSrc]: true };
				}}
			/>
		{:else if item.icon}
			<item.icon class="menu-icon" />
		{:else}
			<span class="menu-stop" class:menu-stop-active={item.current}>
				{#if item.current}<span class="menu-stop-fill"></span>{/if}
			</span>
		{/if}
		{#if i < items.length - 1}
			<span class="menu-line" class:menu-line-active={item.current}></span>
		{/if}
		<span class="menu-text">
			<span class="menu-label">{item.label}</span>
			<span class="menu-subtitle">{item.subtitle ?? ''}</span>
		</span>
	</a>
{/snippet}

<!-- Bound to `active` so the focus trap and scroll lock last through the close animation. -->
<Dialog.Root open={active} onOpenChange={(open) => !open && close()}>
	<Dialog.Content
		forceMount
		id={contentId}
		onCloseAutoFocus={restoreTrigger}
		onEscapeKeydown={(event) => {
			event.preventDefault();
			close();
		}}
		onInteractOutside={(event) => {
			event.preventDefault();
			close();
		}}
		onOpenAutoFocus={focusMenu}
	>
		{#snippet child({ props })}
			<div
				{...props}
				class="menu-dialog"
				class:menu-dialog-active={active}
				role={active ? 'dialog' : undefined}
				aria-modal={active ? 'true' : undefined}
				{...(active ? {} : { 'aria-labelledby': undefined, 'aria-describedby': undefined, tabindex: undefined })}
				style:pointer-events={active ? 'auto' : 'none'}
				style:contain="none"
			>
				{@render children(active, trigger)}

				{#if !hydrated && hasMenu}
					<div bind:this={fallbackMenu} id="{contentId}-fallback" popover="auto" class="fallback-menu">
						<nav aria-label={labels.menu}>
							{#if menuGroups !== undefined}
								{#each menuGroups as group, index}
									{#if isCollapsibleGroup(group)}
										<details
											class="fallback-menu-group"
											data-menu-group={group.label}
											data-menu-group-key={groupStorageKey(group)}
											open={groupStartsOpen(group)}
										>
											<summary id="{contentId}-fallback-group-{index}">{group.label}</summary>
											{@render fallbackItems(group.items, `${contentId}-fallback-group-${index}`, group.label)}
										</details>
									{:else}
										<h2 id="{contentId}-fallback-group-{index}">{group.label}</h2>
										{@render fallbackItems(group.items, `${contentId}-fallback-group-${index}`, group.label)}
									{/if}
								{/each}
							{:else}
								{@render fallbackItems(menuItems)}
							{/if}
						</nav>
					</div>
				{/if}

				{#if active}
					<div
						bind:this={overlay}
						class="menu-overlay"
						class:closing
						style:--menu-ink-stroke={inkStrokeUrl || undefined}
						ontransitionend={(event) => {
							if (closing && event.target === overlay && event.propertyName === 'transform') finishClose();
						}}
					>
						<Dialog.Title class="sr-only">{labels.menu}</Dialog.Title>
						<nav
							class="menu-content"
							class:menu-content-grouped={indexedGroups !== undefined}
							style:--menu-group-count={indexedGroups ? Math.min(indexedGroups.length, 5) : undefined}
							aria-label={labels.menu}
						>
							{#if indexedGroups !== undefined}
								{#each indexedGroups as group, groupIndex (groupStorageKey(group))}
									{@const collapsible = mobileMenu && isCollapsibleGroup(group)}
									{@const groupOpen = !collapsible || isMobileGroupOpen(group)}
									{@const groupHasCurrent = group.items.some((item) => item.current)}
									<div
										class="menu-group"
										data-slot="menu-group"
										data-menu-group={group.label}
										data-collapsible={collapsible ? 'true' : undefined}
										data-open={collapsible ? String(groupOpen) : undefined}
									>
										{#if collapsible}
											<h3 class="menu-group-heading menu-group-heading-collapsible" id="{contentId}-group-{groupIndex}">
												<button
													type="button"
													class="menu-group-toggle"
													aria-expanded={groupOpen}
													aria-controls="{contentId}-group-list-{groupIndex}"
													data-has-current={groupHasCurrent ? 'true' : undefined}
													onclick={() => toggleMobileGroup(group)}
												>
													<span class="menu-group-toggle-label">{group.label}</span>
													<span class="menu-group-toggle-meta" aria-hidden="true">
														<span class="menu-group-count">{group.items.length}</span>
														<ChevronToggle open={groupOpen} size="sm" direction="down" class="menu-group-chevron text-current" />
													</span>
												</button>
											</h3>
											<div
												id="{contentId}-group-list-{groupIndex}"
												class="menu-group-panel"
												data-open={groupOpen ? 'true' : 'false'}
												inert={!groupOpen}
											>
												<div class="menu-group-panel-inner">
													<ul aria-labelledby="{contentId}-group-{groupIndex}">
														{#each group.items as item, i (item.href)}
															<li>{@render menuItem(item, i, group.items, group.offset)}</li>
														{/each}
													</ul>
												</div>
											</div>
										{:else}
											<h3 class="menu-group-heading" id="{contentId}-group-{groupIndex}">{group.label}</h3>
											<ul aria-labelledby="{contentId}-group-{groupIndex}">
												{#each group.items as item, i (item.href)}
													<li>{@render menuItem(item, i, group.items, group.offset)}</li>
												{/each}
											</ul>
										{/if}
									</div>
								{/each}
							{:else}
								{#each menuItems as item, i (item.href)}{@render menuItem(item, i, menuItems)}{/each}
							{/if}
						</nav>
						{#if labels.menuFooter}
							<div class="menu-footer">
								<span class="menu-footer-line"></span>
								<span class="menu-footer-label">{labels.menuFooter}</span>
								<span class="menu-footer-line"></span>
							</div>
						{/if}
					</div>
				{/if}
			</div>
		{/snippet}
	</Dialog.Content>
</Dialog.Root>

<style>
	.fallback-menu { display: none; }
	.fallback-menu:popover-open {
		--fallback-menu-top: calc(var(--app-frame-header-height, var(--nav-clearance)) + 0.5rem);
		display: block;
		position: fixed;
		inset: var(--fallback-menu-top) 0 auto;
		margin: 0 auto;
		inline-size: min(var(--measure-lede), calc(100% - 2rem));
		max-block-size: calc(100dvh - var(--fallback-menu-top) - 1rem);
		padding: 1rem;
		border: 1px solid var(--border-brand);
		border-radius: var(--radius-lg);
		background: var(--background);
		color: var(--foreground);
		box-shadow: var(--shadow-nav);
		font-family: var(--font-body);
		overflow: auto;
		overscroll-behavior: contain;
		pointer-events: auto;
	}
	.fallback-menu h2,
	.fallback-menu-group > summary {
		margin-block: 0.75rem 0.25rem;
		font-size: var(--text-small);
		color: var(--muted-foreground);
	}
	.fallback-menu-group > summary {
		display: flex;
		align-items: center;
		min-block-size: var(--size-tap-min);
		cursor: pointer;
	}
	.fallback-menu h2:first-child,
	.fallback-menu-group:first-child > summary { margin-block-start: 0; }
	.fallback-menu ul { list-style: none; padding: 0; margin: 0; }
	.fallback-menu li a {
		display: flex;
		align-items: center;
		min-block-size: var(--size-tap-min);
		padding-inline: 0.5rem;
		overflow-wrap: anywhere;
	}
	.fallback-menu li a:is(:hover, [aria-current='page']) { color: var(--primary); }

	.menu-group-heading {
		margin-top: 24px;
		font-family: var(--font-body);
		font-size: var(--text-small);
		color: var(--muted-foreground);
	}
	.menu-group-heading-collapsible {
		margin-bottom: 0;
	}
	.menu-group-toggle {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		width: 100%;
		min-block-size: var(--size-tap-min);
		padding: 0.35rem 0;
		border: 0;
		border-bottom: 1px solid var(--border-subtle);
		background: transparent;
		color: inherit;
		font: inherit;
		letter-spacing: inherit;
		text-transform: inherit;
		text-align: start;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			color var(--duration-fast) var(--ease-default),
			border-color var(--duration-fast) var(--ease-default);
	}
	@media (hover: hover) {
		.menu-group-toggle:hover {
			color: var(--primary);
			border-bottom-color: var(--border-brand);
		}
		.menu-group-toggle:hover .menu-group-count {
			color: var(--primary);
			border-color: color-mix(in srgb, var(--primary) 35%, transparent);
		}
		.menu-group-toggle:hover :global(.menu-group-chevron) {
			color: var(--primary);
		}
	}
	.menu-group-toggle[aria-expanded='true'] {
		color: var(--foreground);
		border-bottom-color: var(--border-subtle);
	}
	.menu-group-toggle:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
		border-radius: var(--radius-xs);
	}
	.menu-group-toggle-label {
		min-width: 0;
	}
	.menu-group-toggle-meta {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		flex-shrink: 0;
		color: var(--muted-foreground);
	}
	.menu-group-count {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 1.5rem;
		padding: 0.1rem 0.45rem;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-pill);
		font-family: var(--font-mono);
		font-size: var(--text-caption);
		line-height: 1.25;
		font-variant-numeric: tabular-nums;
		transition:
			color var(--duration-fast) var(--ease-default),
			border-color var(--duration-fast) var(--ease-default);
	}
	.menu-group-toggle[aria-expanded='true'] .menu-group-count {
		color: var(--primary);
		border-color: color-mix(in srgb, var(--primary) 35%, transparent);
	}
	.menu-group-toggle[aria-expanded='true'] :global(.menu-group-chevron) {
		color: var(--primary);
	}
	.menu-group-panel {
		display: grid;
		grid-template-rows: 0fr;
		opacity: 0;
		visibility: hidden;
		transition:
			grid-template-rows var(--duration-normal) cubic-bezier(0.22, 1, 0.36, 1),
			opacity var(--duration-fast) var(--ease-out),
			visibility 0s linear var(--duration-normal);
	}
	.menu-group-panel[data-open='true'] {
		grid-template-rows: 1fr;
		opacity: 1;
		visibility: visible;
		transition:
			grid-template-rows var(--duration-normal) cubic-bezier(0.22, 1, 0.36, 1),
			opacity var(--duration-normal) var(--ease-out) 30ms,
			visibility 0s linear 0s;
	}
	.menu-group-panel-inner {
		overflow: hidden;
		min-height: 0;
	}
	.menu-group-panel-inner > ul {
		padding-top: 0.25rem;
		transform: translateY(-8px);
		transition: transform var(--duration-normal) cubic-bezier(0.22, 1, 0.36, 1);
	}
	.menu-group-panel[data-open='true'] .menu-group-panel-inner > ul {
		transform: translateY(0);
	}
	.menu-content ul { list-style: none; padding: 0; margin: 0; }

	/* Menu dialog */
	.menu-dialog {
		position: fixed;
		inset: 0;
		z-index: var(--z-sheet);
	}
	/* A preceding announcement supplies the initial in-flow offset, including before hydration. */
	:global([data-slot='announcement-banner']) ~ .menu-dialog:not(.menu-dialog-active, :global([data-slot='app-frame-header'] *)) {
		position: sticky;
		inset: 0 auto auto;
	}
	:global([data-slot='announcement-banner']) ~ .menu-dialog:not(.menu-dialog-active, :global([data-slot='app-frame-header'] *)) :global(.nav-root) {
		position: absolute;
	}
	.menu-dialog-active {
		z-index: var(--z-menu);
		background: var(--background);
		background-image: radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--glow) 4%, transparent) 0%, transparent 60%);
	}
	/* Light primary is muted, so the cast-from-above glow needs a stronger mix to read the same. */
	:global([data-theme='light']) .menu-dialog-active {
		background-image: radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--glow) 16%, transparent) 0%, transparent 58%);
	}

	/* AppFrame reserves the in-flow pill and controls together, even before hydration. */
	:global([data-slot='app-frame-header']) .menu-dialog {
		position: relative;
		inset: auto;
	}
	:global([data-slot='app-frame-header']) .menu-dialog :global(.nav-root) {
		position: relative;
		inset: auto;
		padding-block-start: var(--nav-top);
	}
	:global([data-slot='app-frame-header']) .menu-dialog-active::before {
		content: '';
		position: fixed;
		inset: 0;
		background: inherit;
	}

	/* Starts below the pill. Auto margins on the list and footer centre them as a group but collapse to
	   zero when the group is taller than the overlay, so the first item never rides under the pill.
	   Subtract the compact network row's clearance while the menu folds that control away. */
	.menu-overlay {
		position: fixed;
		inset: 0;
		top: calc(var(--app-frame-header-height, var(--chrome-offset, var(--nav-clearance))) - var(--nav-extra-clearance, 0px) + 1rem);
		z-index: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		padding: 0 24px calc(24px + env(safe-area-inset-bottom, 0px));
		overflow-y: auto;
		overscroll-behavior: contain;
		touch-action: pan-y;
		opacity: 1;
		transform: translateY(0) scaleY(1);
		transform-origin: top center;
		transition:
			opacity var(--duration-fast) var(--ease-out),
			transform var(--duration-fast) cubic-bezier(0.22, 1, 0.36, 1);
	}
	/* The reveal starts from these as soon as the menu is inserted, with no timer in between, so the
	   whole menu lands within 200ms of the tap. Without support the menu simply appears. */
	@starting-style {
		.menu-overlay {
			opacity: 0;
			transform: translateY(-12px) scaleY(0.95);
		}
	}
	.menu-overlay.closing {
		opacity: 0;
		transform: translateY(-8px) scaleY(0.96);
		transition:
			opacity var(--duration-normal) ease-in,
			transform var(--duration-normal) cubic-bezier(0.32, 0, 0.67, 0);
	}

	.menu-content {
		position: relative;
		display: flex;
		flex-direction: column;
		width: fit-content;
		max-width: 100%;
		margin-top: auto;
	}
	/* Without a footer the list balances its own top margin. */
	.menu-content:last-child {
		margin-bottom: auto;
	}

	/* Each group keeps its heading and list together in reading and tab order. */
	.menu-content-grouped {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		row-gap: 1.5rem;
		width: 100%;
		max-width: 40rem;
	}
	/* Anchor collapsible mobile menus near the top so opening a group expands downward without
	   shifting toggles above it under the pointer. */
	@media (max-width: 767px) {
		.menu-content-grouped {
			margin-top: 0.75rem;
		}
	}
	.menu-content-grouped .menu-group {
		display: flex;
		flex-direction: column;
		min-width: 0;
		opacity: 1;
		transform: translateY(0);
		transition:
			opacity var(--duration-fast) var(--ease-out),
			transform var(--duration-fast) cubic-bezier(0.22, 1, 0.36, 1);
	}
	@starting-style {
		.menu-content-grouped .menu-group {
			opacity: 0;
			transform: translateY(8px);
		}
	}
	.menu-content-grouped .menu-group-heading {
		margin-top: 0;
	}
	@media (min-width: 768px) {
		.menu-content-grouped {
			--menu-column-gap: 1.5rem;
			display: flex;
			flex-flow: row wrap;
			justify-content: center;
			gap: 2rem var(--menu-column-gap);
			inline-size: fit-content;
			/* Allow space for the three gaps in a four-column menu. */
			max-inline-size: min(100%, calc(var(--container-wide) + 3 * var(--menu-column-gap)));
		}
		.menu-content-grouped .menu-group {
			max-inline-size: 100%;
			overflow-wrap: anywhere;
		}
		.menu-content-grouped:has(> .menu-group:nth-child(4)) {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, auto));
			gap: 2rem min(2rem, 6vw);
			inline-size: fit-content;
			max-inline-size: 100%;
			--menu-grouped-label-size: 1.25rem;
		}
		.menu-content-grouped:has(> .menu-group:nth-child(4)) .menu-group-heading {
			font-size: 0.9375rem;
			font-weight: 600;
			margin-bottom: 0.25rem;
		}
		.menu-content-grouped:has(> .menu-group:nth-child(4)) .menu-item {
			--menu-pad: 12px;
			gap: 14px;
		}
		.menu-content-grouped:has(> .menu-group:nth-child(4)) .menu-item :global(.menu-icon) {
			width: 20px;
			height: 20px;
			margin-top: calc(0.75em - 10px);
		}
		.menu-content-grouped:has(> .menu-group:nth-child(4)) .menu-item:has(> :global(.menu-icon)) .menu-line {
			left: 9px;
			top: calc(var(--menu-pad) + 0.75em + 10px);
			bottom: calc(10px - 0.75em - var(--menu-pad));
		}
		.menu-content-grouped:has(> .menu-group:nth-child(4)) .menu-stop {
			width: 12px;
			height: 12px;
			margin-top: calc(0.75em - 6px);
		}
		.menu-content-grouped:has(> .menu-group:nth-child(4)) .menu-line {
			left: 5px;
			top: calc(var(--menu-pad) + 0.75em + 6px);
		}
		.menu-content-grouped:has(> .menu-group:nth-child(5)) {
			grid-template-columns: repeat(auto-fit, minmax(13.5rem, 1fr));
			gap: 2rem var(--menu-column-gap);
			inline-size: min(100%, var(--container-wide));
			--menu-grouped-label-size: clamp(1.25rem, 1.55vw, 1.5rem);
		}
	}
	@media (min-width: 1280px) {
		.menu-content-grouped:has(> .menu-group:nth-child(4)):not(:has(> .menu-group:nth-child(5))) {
			--menu-column-gap: 2rem;
			grid-template-columns: repeat(4, minmax(0, auto));
			gap: 2rem var(--menu-column-gap);
			max-inline-size: min(100%, calc(var(--container-wide) + 3 * var(--menu-column-gap)));
			--menu-grouped-label-size: 1.375rem;
		}
		.menu-content-grouped:has(> .menu-group:nth-child(5)) {
			--menu-column-gap: 2rem;
			grid-template-columns: repeat(var(--menu-group-count, 5), minmax(0, 1fr));
			inline-size: min(100%, 92rem);
		}
	}
	.menu-item {
		position: relative;
		display: flex;
		align-items: flex-start;
		gap: 20px;
		--menu-pad: 14px;
		padding-block: var(--menu-pad);
		font-size: var(--text-menu-label-mobile);
		text-decoration: none;
		opacity: 1;
		transform: translateY(0);
		-webkit-tap-highlight-color: transparent;
		/* No per-item entrance: the panel's 150ms reveal shows the items with it. */
		transition: color var(--duration-fast) var(--ease-default);
	}
	.menu-item:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 4px;
		border-radius: var(--radius-xs);
	}
	.menu-overlay.closing .menu-item {
		opacity: 0;
		transform: translateY(-8px);
		transition:
			opacity 0.12s ease-in min(calc(var(--item-index) * 10ms), 50ms),
			transform 0.12s ease-in min(calc(var(--item-index) * 10ms), 50ms);
	}

	.menu-stop {
		position: relative;
		flex-shrink: 0;
		width: 14px;
		height: 14px;
		margin-top: 5px;
		border: 2px solid var(--border-subtle);
		border-radius: 50%;
		transition: border-color var(--duration-fast);
	}
	.menu-stop-active {
		border-color: var(--primary);
		box-shadow: 0 0 12px color-mix(in srgb, var(--glow) 40%, transparent);
	}
	.menu-stop-fill {
		position: absolute;
		inset: 2px;
		border-radius: 50%;
		background: var(--primary);
	}
	/* Centred on the label's first line (line-height 1.5). */
	.menu-item :global(.menu-icon) {
		flex-shrink: 0;
		width: 24px;
		height: 24px;
		margin-top: calc(0.75em - 12px);
		color: var(--primary);
		object-fit: contain;
		stroke-width: 1.75;
		transition:
			color var(--duration-fast) var(--ease-default),
			fill var(--duration-fast) var(--ease-default);
	}
	.menu-item :global(.menu-icon-image) {
		border-radius: var(--radius-xs);
	}
	.menu-item-active :global(.menu-icon) {
		color: var(--primary);
		fill: color-mix(in srgb, var(--primary) 25%, transparent);
		filter: drop-shadow(0 0 6px color-mix(in srgb, var(--glow) 50%, transparent));
	}
	.menu-line {
		position: absolute;
		left: 6px;
		top: calc(var(--menu-pad) + 19px);
		bottom: calc(-1 * var(--menu-pad));
		width: 2px;
		background: color-mix(in srgb, var(--foreground) 6%, transparent);
		transition: background-color var(--duration-fast) var(--ease-default);
	}
	.menu-item:has(> :global(.menu-icon)) .menu-line {
		left: 11px;
		top: calc(var(--menu-pad) + 0.75em + 12px);
		bottom: calc(12px - 0.75em - var(--menu-pad));
	}
	.menu-line-active {
		background: linear-gradient(
			to bottom,
			color-mix(in srgb, var(--primary) 40%, transparent),
			color-mix(in srgb, var(--foreground) 6%, transparent)
		);
	}

	.menu-text {
		display: block;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	/* Inline fragment painting with box-decoration-break: clone keeps the hand-drawn subline
	   tight to each wrapped line's own words rather than spanning the full column width. */
	.menu-label {
		display: inline;
		font-family: var(--font-heading);
		font-weight: 600;
		line-height: 1.5;
		color: var(--secondary-foreground);
		padding-bottom: 4px;
		background-image: var(--menu-ink-stroke);
		background-repeat: no-repeat;
		background-position: 0 100%;
		background-size: 0% 6px;
		-webkit-box-decoration-break: clone;
		box-decoration-break: clone;
		transition:
			color var(--duration-fast) var(--ease-default),
			text-shadow var(--duration-fast) var(--ease-default),
			background-size var(--duration-normal) cubic-bezier(0.22, 1, 0.36, 1);
	}
	@media (min-width: 768px) {
		.menu-item {
			font-size: var(--menu-grouped-label-size, var(--text-menu-label-desktop));
		}
	}
	.menu-item-active .menu-label {
		color: var(--primary);
		text-shadow: 0 0 8px color-mix(in srgb, var(--glow) 50%, transparent);
		background-size: 100% 6px;
	}
	.menu-item:focus-visible .menu-label {
		background-size: 100% 6px;
	}
	/* Hover recolours the label and draws its hand-drawn subline; it never adds a halo (D21). */
	@media (hover: hover) {
		.menu-item:hover .menu-label {
			color: var(--primary);
			background-size: 100% 6px;
		}
		.menu-item:hover .menu-stop {
			border-color: var(--primary);
		}
		.menu-item:hover :global(.menu-icon) {
			color: var(--primary-hover);
		}
		.menu-item:hover .menu-line {
			background: color-mix(in srgb, var(--primary) 30%, transparent);
		}
	}
	.menu-subtitle {
		display: block;
		margin-top: 2px;
		font-family: var(--font-mono);
		font-size: var(--text-menu-subtitle);
		color: var(--muted-foreground);
		letter-spacing: 0;
	}
	.menu-subtitle:empty {
		display: none;
	}

	/* In flow, so it never overlaps the last item. */
	.menu-footer {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		gap: 16px;
		margin-bottom: auto;
		padding-top: 24px;
	}
	.menu-footer-line {
		width: 40px;
		height: 1px;
		background: color-mix(in srgb, var(--primary) 20%, transparent);
	}
	.menu-footer-label {
		font-family: var(--font-mono);
		font-size: var(--text-menu-subtitle);
		letter-spacing: 0;
		text-transform: uppercase;
		color: color-mix(in srgb, var(--primary) 85%, transparent);
		white-space: nowrap;
	}

	@media (max-height: 720px) {
		.menu-item {
			min-height: 44px;
			--menu-pad: 10px;
			font-size: var(--menu-grouped-label-size, clamp(1.5rem, 2vw, 1.75rem));
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.menu-overlay,
		.menu-content-grouped .menu-group,
		.menu-item,
		.menu-label,
		.menu-item :global(.menu-icon),
		.menu-line,
		.menu-group-toggle,
		.menu-group-count,
		.menu-group-panel,
		.menu-group-panel-inner > ul {
			transition: none;
		}
		.menu-group-panel-inner > ul {
			transform: none;
		}
	}
</style>
