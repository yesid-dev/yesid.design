<!--
  Listing page frame. Expressive (default): on desktop a vertical edge title (a decorative
  RailTitle) and accent rail beside the page, a blueprint header and the hazard rule. Reading: the
  visible horizontal h1 at every width, sentence-case subtitle, no artwork, edge title or rail, and
  a neutral line. `rule` picks the rule under the header in either presentation (`dimension` is
  THE divider, D22); it is the one line between the header and the list. Both: a filter column
  (search plus a filter panel that collapses below 1024px) and the results. With
  `resultCountText`, a visually hidden polite status announces the result count when it changes.

  CSS shows the panel from 1024px in every state, so desktop filters work before hydration and
  without JavaScript. Below 1024px a closed panel is `visibility: hidden`, never `inert`.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ProductFamily } from './product-family.js';

	export interface ListingFrameProps {
		/** Scopes the product register for this frame and its descendants. */
		family?: ProductFamily;
		/**
		 * `expressive` (default): edge title, accent rail, blueprint header and hazard rule.
		 * `reading`: the visible horizontal title at every width; ignores `edgeTitle` and `blueprint`.
		 */
		presentation?: 'expressive' | 'reading';
		/**
		 * The rule under the header: `hazard` tape (the expressive default), a neutral `line` (the
		 * reading default) or the `dimension` line (THE divider, D22). It is the one line between
		 * the header and the list: the search has no rule of its own.
		 */
		rule?: 'hazard' | 'line' | 'dimension';
		/** The page h1; in the expressive presentation visually hidden from 1024px, where the edge title shows. */
		heading: string;
		/** Defaults to `heading`. Decorative, so hidden from assistive technology. Expressive only. */
		edgeTitle?: string;
		/**
		 * Forwards `RailTitle`'s `clipAtHeader`. Defaults to true: a departing edge title is clipped
		 * above the header clearance line. Set false to let it leave naturally with its section,
		 * keeping the frame's geometry, sticky edge column and metro decoration unchanged.
		 */
		clipAtHeader?: boolean;
		subtitle: string;
		description?: string;
		/** Header artwork drawn in the frame's `--blueprint-ink`. Expressive only. */
		blueprint?: Snippet;
		/** Beside the header copy from 1024px, below it on smaller screens. */
		aside?: Snippet;
		/** Runs once on mount, e.g. to start a scroll scrub; the returned cleanup runs on unmount. */
		onHeaderMount?: (header: HTMLElement, frame: HTMLElement) => (() => void) | void;
		/** Text of the button that opens the filter panel below 1024px. */
		filterLabel: string;
		/**
		 * The result count in words, for example from `filterCountText`. A visually hidden polite
		 * status that is always present announces it whenever it changes (after a search or filter),
		 * even when the visible FilterSummary only shows while filters are active.
		 */
		resultCountText?: string;
		search?: Snippet;
		filters: Snippet;
		children: Snippet;
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import ChevronToggle from '../brand/ChevronToggle.svelte';
	import ListingRail from './ListingRail.svelte';
	import { Separator } from '../primitives/separator/index.js';
	import { inheritProductFamily } from './product-family.js';

	let {
		family,
		presentation,
		rule,
		heading,
		edgeTitle,
		clipAtHeader,
		subtitle,
		description,
		blueprint,
		aside,
		onHeaderMount,
		filterLabel,
		resultCountText,
		search,
		filters,
		children,
	}: ListingFrameProps = $props();

	const resolvedFamily = inheritProductFamily(() => family);
	const resolvedPresentation = $derived(presentation ?? (resolvedFamily() === 'app' ? 'reading' : 'expressive'));
	const reading = $derived(resolvedPresentation === 'reading');
	const drawnRule = $derived(rule ?? (reading ? 'line' : 'hazard'));
	const uid = $props.id();
	const panelId = `${uid}-filters`;
	let filterOpen = $state(false);
	function toggleFilters(): void { filterOpen = !filterOpen; }

	let frameEl: HTMLElement;
	let headerEl: HTMLElement;
	onMount(() => {
		const cleanup = onHeaderMount?.(headerEl, frameEl);
		return () => cleanup?.();
	});
</script>

<section
	bind:this={frameEl}
	class="listing-layout"
	class:listing-layout--reading={reading}
	data-slot="listing-frame"
	data-family={family}
	data-presentation={resolvedPresentation}
	data-rule={drawnRule}
>
	{#if !reading}
		<ListingRail heading={edgeTitle ?? heading} decorative {clipAtHeader} />
	{/if}

	<div class="listing-main">
		<header
			bind:this={headerEl}
			class="listing-blueprint-header"
			data-slot="blueprint-listing-header"
		>
			{#if !reading}
				<div class="listing-blueprint-art" data-slot="blueprint-listing-art">
					{@render blueprint?.()}
				</div>
			{/if}

			<div
				class="listing-header-content"
				class:listing-header-content--aside={aside !== undefined}
				data-slot="blueprint-listing-content"
			>
				<div class="listing-header-text">
					{#if reading}
						<h1 class="listing-heading">{heading}</h1>
					{:else}
						<h1 class="listing-mobile-heading">
							{heading}<span class="listing-heading-dot" aria-hidden="true">.</span>
						</h1>
					{/if}
					<p class="listing-header-subtitle">{subtitle}</p>
					{#if description}
						<p class="listing-header-description">{description}</p>
					{/if}
				</div>

				{@render aside?.()}
			</div>
		</header>

		{#if drawnRule === 'line'}
			<div class="listing-line" data-testid="listing-page-separator" aria-hidden="true"></div>
		{:else if drawnRule === 'dimension'}
			<Separator variant="dimension" data-testid="listing-page-separator" />
		{:else}
			<Separator variant="hazard" data-testid="listing-page-separator" />
		{/if}

		<div class="listing-grid">
			<aside class="listing-filter-column" data-slot="listing-filter-column">
				<div class="listing-filter-sticky">
					{#if search}
						<div class="listing-filter-search" data-slot="listing-filter-search">
							{@render search()}
						</div>
					{/if}

					<button
						type="button"
						class="mobile-filter-toggle tap-press"
						data-slot="listing-filter-toggle"
						aria-expanded={filterOpen}
						aria-controls={panelId}
						onclick={toggleFilters}
					>
						<span>{filterLabel}</span>
						<ChevronToggle
							open={filterOpen}
							size="sm"
							direction="right"
						/>
					</button>

					<div
						id={panelId}
						class="listing-filter-panel"
						data-slot="listing-filter-panel"
						data-state={filterOpen ? 'open' : 'closed'}
					>
						<div class="listing-filter-overflow">
							<div class="listing-filter-shell">{@render filters()}</div>
						</div>
					</div>
				</div>
			</aside>

			<div class="listing-content" data-slot="listing-content">
				{#if resultCountText !== undefined}
					<p class="sr-only" role="status" data-slot="listing-result-status">{resultCountText}</p>
				{/if}
				{@render children()}
			</div>
		</div>
	</div>
</section>

<style>
	.listing-layout {
		display: block;
		width: 100%;
		min-width: 0;
	}

	.listing-main,
	.listing-content {
		min-width: 0;
	}

	/* Header */
	.listing-blueprint-header {
		position: relative;
		margin-top: calc(-1 * var(--chrome-offset, 0px));
		padding-top: var(--chrome-offset, 0px);
	}

	.listing-layout:not(.listing-layout--reading) .listing-blueprint-header {
		display: grid;
		align-items: end;
		min-height: calc(100px + var(--chrome-offset, 0px));
		overflow: hidden;
	}

	/* Every drawing in the header takes this ink, over any inline opacity the caller sets. */
	.listing-blueprint-art {
		--blueprint-ink: 0.32;
		position: absolute;
		inset: 0;
	}

	:global([data-theme='light']) .listing-blueprint-art,
	:global(.theme-light) .listing-blueprint-art {
		--blueprint-ink: 0.5;
	}

	/* The tokens' light palette also applies with no stored theme when the system is light. */
	@media (prefers-color-scheme: light) {
		:global(:root:not([data-theme='dark'])) .listing-blueprint-art {
			--blueprint-ink: 0.5;
		}
	}

	.listing-blueprint-art :global(.blueprint-bg .hero-svg),
	.listing-blueprint-art :global(.blueprint-bg .edge-details .edge-detail) {
		opacity: var(--blueprint-ink) !important;
	}

	.listing-header-content {
		position: relative;
		z-index: calc(var(--z-content) + 10);
		display: grid;
		gap: 0.875rem;
		min-width: 0;
	}

	/* Solid page colour under each glyph, then a soft halo where strokes cross the copy. */
	.listing-layout:not(.listing-layout--reading) .listing-header-content {
		padding: 1rem var(--space-page-x);
		text-shadow:
			0 0 0 var(--background),
			0 0 0.2em var(--background),
			0 0 0.5em var(--background);
	}

	.listing-header-text {
		min-width: 0;
	}

	.listing-mobile-heading {
		margin: 0;
		font-family: var(--font-heading);
		font-size: clamp(2rem, 5vw, 2.5rem);
		font-weight: 900;
		color: var(--foreground);
		letter-spacing: 0;
		line-height: 1;
	}

	.listing-heading-dot {
		color: var(--primary);
	}

	.listing-layout:not(.listing-layout--reading) .listing-header-subtitle {
		margin: 0.35rem 0 0;
		font-family: var(--font-mono);
		font-size: 1rem;
		color: var(--accent-text);
		letter-spacing: 0;
		text-transform: uppercase;
	}

	.listing-layout:not(.listing-layout--reading) .listing-header-description {
		margin: 0.375rem 0 0;
		font-size: var(--text-small);
		color: color-mix(in srgb, var(--muted-foreground) 50%, var(--foreground));
		line-height: 1.4;
	}

	/* Filter column and results */
	.listing-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		width: 100%;
	}

	.listing-filter-column {
		min-width: 0;
	}

	.listing-filter-sticky {
		padding: 1.5rem 1rem 1rem;
	}

	.listing-filter-search {
		margin-bottom: 1rem;
	}

	.listing-content {
		padding: 0 1rem 5.5rem;
	}

	.mobile-filter-toggle {
		display: flex;
		width: 100%;
		min-height: 44px;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		border-radius: var(--radius-md);
		border: 2px solid var(--border-brand);
		background: var(--card);
		padding: 0.75rem 0.875rem;
		font-family: var(--font-mono);
		font-size: var(--text-control);
		font-weight: 700;
		letter-spacing: 0;
		text-transform: uppercase;
		color: var(--foreground);
		cursor: pointer;
		white-space: nowrap;
		transition:
			border-color var(--duration-normal) var(--ease-default),
			color var(--duration-normal) var(--ease-default);
	}

	/* Keyboard focus keeps the standard focus ring from base.css beside the colour change. */
	.mobile-filter-toggle:hover,
	.mobile-filter-toggle:focus-visible {
		border-color: var(--primary);
		color: var(--primary);
	}

	/* Hidden only once the close animation ends, so the content doesn't vanish mid-collapse. */
	.listing-filter-panel {
		display: grid;
		grid-template-rows: 0fr;
		visibility: hidden;
		transition:
			grid-template-rows var(--duration-normal) var(--ease-default),
			visibility 0s linear var(--duration-normal);
	}

	.listing-filter-panel[data-state='open'] {
		grid-template-rows: 1fr;
		visibility: visible;
		transition:
			grid-template-rows var(--duration-normal) var(--ease-default),
			visibility 0s;
	}

	.listing-filter-overflow {
		min-height: 0;
		overflow: hidden;
	}

	.listing-filter-shell {
		margin-top: 0.75rem;
		border: 2px solid var(--border-brand);
		border-radius: var(--radius-md);
		background: var(--card);
		padding: 0.875rem;
	}

	@media (min-width: 768px) and (max-width: 1023.98px) {
		.listing-mobile-heading {
			font-size: clamp(2.5rem, 4vw, 3rem);
		}

		.listing-filter-sticky {
			padding: 2rem 1.5rem 1rem;
		}

		.listing-content {
			padding: 0 1.5rem 6rem;
		}
	}

	@media (min-width: 1024px) {
		.listing-layout:not(.listing-layout--reading) {
			display: grid;
			grid-template-columns: auto 2px minmax(0, 1fr);
			margin-top: calc(-1 * var(--chrome-offset, 0px));
		}

		.listing-layout:not(.listing-layout--reading) > .listing-main {
			padding-top: var(--chrome-offset, 0px);
		}

		.listing-layout:not(.listing-layout--reading) .listing-blueprint-header {
			min-height: calc(160px + var(--chrome-offset, 0px));
		}

		.listing-header-content--aside {
			grid-template-columns: minmax(0, 1fr) minmax(18rem, 22rem);
			align-items: end;
			gap: clamp(2rem, 5vw, 5rem);
		}

		.listing-mobile-heading {
			position: absolute;
			width: 1px;
			height: 1px;
			padding: 0;
			margin: -1px;
			overflow: hidden;
			clip: rect(0, 0, 0, 0);
			white-space: nowrap;
			border: 0;
		}

		.listing-layout:not(.listing-layout--reading) .listing-header-subtitle {
			font-size: 1.1rem;
		}

		.listing-grid {
			grid-template-columns: clamp(220px, 22vw, 320px) minmax(0, 1fr);
		}

		.listing-filter-sticky {
			position: sticky;
			top: var(--chrome-offset, 0px);
			max-height: calc(100dvh - var(--chrome-offset, 0px));
			overflow-y: auto;
			/* Reaching the filters' end never hands the scroll on to the page. */
			overscroll-behavior: contain;
			padding: 1rem;
		}

		/* One line parts the header from the list: the rule under the header, no dashed rule here. */
		.listing-filter-search {
			margin-bottom: 1.5rem;
			padding: 0.75rem 0 1.25rem;
		}

		.mobile-filter-toggle {
			display: none;
		}

		/* Always shown on desktop, whatever the stored mobile state. Block layout lets the first
		   section's top margin collapse into the search's, as in a plain sidebar. */
		.listing-filter-panel,
		.listing-filter-panel[data-state='open'] {
			display: block;
			visibility: visible;
			transition: none;
		}

		.listing-filter-overflow {
			overflow: visible;
		}

		.listing-filter-shell {
			margin-top: 0;
			border: 0;
			border-radius: 0;
			background: transparent;
			padding: 0;
		}

		.listing-content {
			padding: 2rem 1.5rem 6rem;
		}
	}

	/* Reading presentation: a plain heading block on the page colour, inset like the filter column
	   and the results below it so the title, the line and the search share one left edge. */
	.listing-layout--reading {
		--listing-inset: 1rem;
	}

	.listing-layout--reading .listing-header-content {
		padding: 1.5rem var(--listing-inset) clamp(1.5rem, 1rem + 2vw, 2.5rem);
	}

	.listing-heading {
		max-width: 24em;
		margin: 0;
		font-family: var(--font-heading);
		font-size: var(--text-title);
		font-weight: 750;
		line-height: 1.15;
		letter-spacing: var(--tracking-tight);
		color: var(--foreground);
		overflow-wrap: anywhere;
		text-wrap: balance;
	}

	.listing-layout--reading .listing-header-subtitle {
		max-width: 38em;
		margin: 0.75rem 0 0;
		font-family: var(--font-body);
		font-size: var(--text-reading-support);
		line-height: 1.5;
		color: color-mix(in srgb, var(--muted-foreground) 35%, var(--foreground));
	}

	.listing-layout--reading .listing-header-description {
		max-width: 38em;
		margin: 0.5rem 0 0;
		font-size: var(--text-small);
		line-height: 1.5;
		color: var(--muted-foreground);
	}

	.listing-line {
		height: 1px;
		margin-inline: var(--listing-inset);
		background: var(--border);
	}

	@media (min-width: 768px) and (max-width: 1023.98px) {
		.listing-layout--reading {
			--listing-inset: 1.5rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.mobile-filter-toggle,
		.listing-filter-panel,
		.listing-filter-panel[data-state='open'] {
			transition: none;
		}
	}

</style>
