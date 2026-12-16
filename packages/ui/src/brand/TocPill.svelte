<!--
  Mobile table of contents: a floating pill with the active heading and counter that opens the
  shared bottom Sheet primitive with TOC entries. The page owns the active id.
-->
<script lang="ts" module>
	import type { TocEntry } from './toc.js';
	import type { SectionJump } from './section-jump.js';

	export interface TocPillProps {
		entries: TocEntry[];
		activeId?: string;
		navigation?: SectionJump;
		/** Appended to the visible text to form the pill's accessible name. */
		openAria: string;
		closeAria: string;
		/** Overrides the controller action when the consumer owns additional navigation policy. */
		onNavigate?: (id: string) => void;
		/** Shows the "n/total" position (default). Pass false on reading pages where it carries no meaning. */
		counter?: boolean;
	}
</script>

<script lang="ts">
	import { flushSync } from 'svelte';
	import ChevronToggle from './ChevronToggle.svelte';
	import TocBadge from './TocBadge.svelte';
	import { Sheet, SheetBody, SheetContent, SheetTitle } from '../primitives/sheet/index.js';
	import { flattenToc, resolveTocCounter } from './toc.js';
	import { defaultSectionJump } from './section-jump.js';

	let {
		entries,
		activeId: activeIdProp,
		navigation: navigationProp,
		openAria,
		closeAria,
		onNavigate,
		counter: showCounter = true,
	}: TocPillProps = $props();
	const navigation = $derived(navigationProp ?? defaultSectionJump);
	const activeId = $derived(activeIdProp ?? navigation.activeId);

	const flat = $derived(flattenToc(entries));
	const activeIndex = $derived(
		Math.max(
			0,
			flat.findIndex((e) => e.id === activeId),
		),
	);
	const activeName = $derived(flat[activeIndex]?.title ?? '');
	const counter = $derived(resolveTocCounter(entries, activeId));

	let drawerOpen = $state(false);
	let pillBtn = $state<HTMLButtonElement>();
	let drawerBody = $state<HTMLDivElement | null>(null);

	function closeDrawer(restoreFocus = false): void {
		flushSync(() => {
			drawerOpen = false;
		});
		if (restoreFocus) pillBtn?.focus({ preventScroll: true });
	}

	function scrollTo(id: string): void {
		closeDrawer(true);
		if (onNavigate) onNavigate(id);
		else void navigation.jump(id);
	}
</script>

<div class="toc-pill-container flex justify-center lg:hidden" data-testid="toc-pill">
	<button
		type="button"
		bind:this={pillBtn}
		class="tap-press toc-pill"
		onclick={() => (drawerOpen = !drawerOpen)}
		aria-expanded={drawerOpen}
		aria-haspopup="dialog"
		aria-label={showCounter
			? `${activeName} ${counter.current}/${counter.total} · ${openAria}`
			: `${activeName} · ${openAria}`}
	>
		<!-- The accessible name starts with the visible text (WCAG 2.5.3, label in name). -->
		<div class="h-1.5 w-1.5 rounded-full bg-primary"></div>
		<span class="toc-pill-name font-mono text-caption">
			{activeName}
		</span>
		{#if showCounter}
			<span class="toc-pill-counter font-mono text-micro">
				{counter.current}/{counter.total}
			</span>
		{/if}
		<ChevronToggle open={drawerOpen} size="sm" direction="down" />
	</button>

	<Sheet bind:open={drawerOpen}>
		<SheetContent
			side="bottom"
			closeLabel={closeAria}
			portalProps={{ disabled: true }}
			preventScroll={false}
			class="toc-drawer pointer-events-auto max-h-[75dvh] gap-0 overflow-hidden p-0 data-[state=closed]:animate-none data-[state=closed]:duration-0"
			onOpenAutoFocus={(event) => {
				const first = drawerBody?.querySelector<HTMLElement>('.toc-drawer-item');
				if (first) {
					event.preventDefault();
					first.focus();
				}
			}}
			onCloseAutoFocus={(event) => {
				event.preventDefault();
				pillBtn?.focus({ preventScroll: true });
			}}
		>
			<SheetTitle class="sr-only">{openAria}</SheetTitle>
			<SheetBody bind:ref={drawerBody} class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pr-12">
				{#if drawerOpen}
					<nav class="toc-drawer-nav flex flex-col gap-0.5" aria-label={openAria}>
						{#each entries as entry (entry.id)}
							<button
								type="button"
								class="tap-press toc-drawer-item"
								class:active={activeId === entry.id}
								aria-current={activeId === entry.id ? 'location' : undefined}
								onclick={() => scrollTo(entry.id)}
							>
								<span class="toc-drawer-badge"
									><TocBadge badge={entry.badge} iconClass="h-4 w-4 shrink-0 text-primary" /></span
								>
								<span class="toc-drawer-label">{entry.title}</span>
							</button>
							{#each entry.children as child (child.id)}
								<button
									type="button"
									class="tap-press toc-drawer-item toc-drawer-sub"
									class:active={activeId === child.id}
									aria-current={activeId === child.id ? 'location' : undefined}
									onclick={() => scrollTo(child.id)}
								>
									<span class="toc-drawer-label">{child.title}</span>
								</button>
							{/each}
						{/each}
					</nav>
				{/if}
			</SheetBody>
		</SheetContent>
	</Sheet>
</div>

<style>
	/* Keeps headings landed by navigation clear of the pill. 1023.98px is below the desktop token. */
	@media (max-width: 1023.98px) {
		:global(html:has(.toc-pill-container) .section-header) {
			scroll-margin-bottom: calc(5rem + env(safe-area-inset-bottom, 0px));
		}

		/* With a SurfaceRail pill on the same page the two pills would share one spot, so the
		   contents pill stacks 8px above it (44px pill), and steps aside while the rail sheet,
		   which opens over that spot, is open. */
		:global(html:has([data-slot='surface-rail-mobile']:not([data-pill='false'])) .toc-pill-container) {
			bottom: calc(20px + 44px + 8px + env(safe-area-inset-bottom, 0px));
		}
		:global(html:has([data-slot='surface-rail-mobile'][data-open='true']) .toc-pill-container) {
			visibility: hidden;
		}
		:global(html:has(.toc-pill-container):has([data-slot='surface-rail-mobile']:not([data-pill='false'])) .section-header) {
			scroll-margin-bottom: calc(5rem + 52px + env(safe-area-inset-bottom, 0px));
		}
	}

	.toc-pill-container {
		position: fixed;
		inset-inline: 0;
		bottom: calc(20px + env(safe-area-inset-bottom, 0px));
		z-index: var(--z-sheet);
		pointer-events: none;
	}

	.toc-pill-container :global([data-slot='sheet-overlay']) {
		pointer-events: auto;
	}

	.toc-pill {
		pointer-events: auto;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 12px 20px;
		min-height: 44px;
		/* A fixed width, so a new active section name never resizes or shifts the centred pill. */
		width: min(20rem, calc(100vw - 2rem));
		/* Nearly opaque, so the pill needs no backdrop blur re-rendered on every scrolled frame. */
		background: color-mix(in srgb, var(--background) 96%, transparent);
		border: 1px solid color-mix(in srgb, var(--primary) 20%, transparent);
		border-radius: var(--radius-pill);
		cursor: pointer;
		white-space: nowrap;
	}

	.toc-pill > :not(.toc-pill-name) {
		flex-shrink: 0;
	}

	.toc-pill-name {
		flex: 1;
		min-width: 0;
		text-align: left;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: color-mix(in srgb, var(--foreground) 65%, transparent);
	}

	.toc-pill-counter {
		color: var(--primary);
		font-variant-numeric: tabular-nums;
	}

	.toc-drawer-item {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 14px;
		min-height: 44px;
		border: none;
		background: none;
		border-radius: 8px;
		cursor: pointer;
		font-family: var(--font-heading);
		font-size: var(--text-mono);
		color: color-mix(in srgb, var(--foreground) 72%, transparent);
		transition:
			background var(--duration-fast) var(--ease-default),
			color var(--duration-fast) var(--ease-default);
		text-align: left;
		width: 100%;
	}

	.toc-drawer-badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 1.75rem;
		flex-shrink: 0;
	}

	.toc-drawer-label {
		min-width: 0;
	}

	.toc-drawer-item:hover {
		background: color-mix(in srgb, var(--primary) 6%, transparent);
		color: var(--foreground);
	}

	.toc-drawer-item.active {
		color: var(--primary);
		font-weight: 600;
	}

	.toc-drawer-item:focus-visible,
	.toc-pill:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}

	.toc-drawer-sub {
		padding-left: 40px;
		font-size: var(--text-caption);
		color: color-mix(in srgb, var(--foreground) 65%, transparent);
	}

	.toc-drawer-sub.active {
		color: var(--primary);
	}

	@media (prefers-reduced-motion: reduce) {
		.toc-drawer-item {
			transition: none;
		}
	}
</style>
