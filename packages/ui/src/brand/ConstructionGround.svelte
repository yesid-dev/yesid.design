<!--
  Construction artwork ground above a footer (wraps ConstructionProps).

  The ground grows smoothly from 0px to its full height (`--size-construction-ground` on
  tablet/desktop, `--size-construction-ground-compact` at `--tablet-max`, overridable via
  `--construction-ground-height`) as the props rise out of the footer top, pushing the footer
  cleanly as you scroll with zero blank gap before the reveal starts:
  - the stage stays at full `--ground-height` anchored to the bottom edge inside `overflow: clip`,
    so SVG props and background grids never scale or stretch;
  - height updates directly with rAF-coalesced scroll progress (no competing CSS block-size
    transition fighting scroll frames) inside `contain: layout style` for smooth low-end FPS;
  - the 0 -> 1 reveal is driven from the stable top edge (`floor.getBoundingClientRect().top`),
    starting when that top edge enters 95% of the viewport and completing over
    `min(viewportHeight * 0.25, max(48, fullScrollBottom - groundTopDoc - viewportHeight * 0.05))`;
  - keyboard focus landing after the ground, End, and Page Down / Space within two screens open
    the ground synchronously via flushSync before the browser scrolls; pointer presses on footer
    links never trigger a synchronous height jump so clicks stay locked on target;
  - reduced motion and SSR/no-JS render full height with the props in place (`--ground-progress: 1`);
  - fixtures may stand up to `--construction-ground-headroom` (default 0) above the ground.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ConstructionGroundProps {
		/** Original warm spotlight treatment; plain artwork by default. */
		lighting?: boolean;
		/** Spread the group along the ground. */
		layout?: 'original' | 'spread' | 'around-fixture';
		/** Include an unlit fixture in the moving group. */
		floodlight?: boolean;
		/** Active scroll viewport; omit for the window. */
		revealRoot?: Element;
		/**
		 * Stationary pieces (such as a lit ConstructionFloodlight and its beam) on the stage outside
		 * the moving props group. The ground clips them. To let them stand above it, set
		 * `--construction-ground-headroom` to that height and reserve the same space above the ground:
		 * the clip opens to it over the last fifth of the reveal. Inside them the CSS custom property
		 * `--ground-progress` is the reveal from 0 to 1, for fixture motion.
		 */
		fixtures?: Snippet;
	}
</script>

<script lang="ts">
	import { flushSync } from 'svelte';
	import { observeSize } from '../internal/observe-size.js';
	import ConstructionProps from './ConstructionProps.svelte';

	let {
		lighting = false,
		layout = 'original',
		floodlight = false,
		revealRoot,
		fixtures,
	}: ConstructionGroundProps = $props();

	let ground = $state<HTMLElement>();
	let stage = $state<HTMLElement>();
	// SSR and no-JS keep full height and show the props.
	let progress = $state(1);
	let opened = $state(false);
	let lastInteraction: 'keyboard' | 'pointer' | null = null;
	const effectiveProgress = $derived(opened ? 1 : progress);

	$effect(() => {
		const floor = ground;
		const artwork = stage;
		const root = revealRoot;
		if (!floor || !artwork || opened) return;

		const viewport = root ?? window;
		const visualViewport = root ? null : window.visualViewport;
		const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
		// Default to active until IntersectionObserver confirms the ground is far off screen,
		// preserving deterministic synchronous updates in environments where IO never fires.
		let nearViewport = true;
		let scrollFrame: number | undefined;

		const update = () => {
			scrollFrame = undefined;
			const viewportHeight =
				root?.clientHeight ??
				(visualViewport && visualViewport.height > 0
					? visualViewport.height
					: document.documentElement.clientHeight);
			const viewportTop = root ? root.getBoundingClientRect().top + root.clientTop : (visualViewport?.offsetTop ?? 0);
			const scrollTop = root ? root.scrollTop : window.scrollY + (visualViewport?.offsetTop ?? 0);
			const scrollBottom = root ? root.scrollHeight : document.documentElement.scrollHeight;
			// Drive progress from the stable top edge so expanding the ground downward never moves
			// the reference edge or oscillates scroll travel.
			const floorRect = floor.getBoundingClientRect();
			const edge = floorRect.top - viewportTop;
			const groundTopDoc = edge + scrollTop;
			const fullHeight = artwork.getBoundingClientRect().height;
			const collapsedScrollBottom = scrollBottom - floorRect.height;
			const fullScrollBottom = scrollBottom + Math.max(0, fullHeight - floorRect.height);
			const remaining = fullScrollBottom - groundTopDoc - viewportHeight * 0.05;
			const range = Math.min(viewportHeight * 0.25, Math.max(48, remaining));
			const distance = viewportHeight * 0.95 - edge;
			const atScrollEnd = fullScrollBottom > viewportHeight && scrollTop + viewportHeight >= fullScrollBottom - 0.5;
			const next =
				motion.matches ||
				viewportHeight <= 0 ||
				collapsedScrollBottom <= viewportHeight + 0.5 ||
				range <= 0 ||
				(atScrollEnd && distance > 0)
					? 1
					: Math.max(0, Math.min(1, distance / range));
			if (next === 0 || next === 1 || Math.abs(next - progress) > 0.001) {
				progress = next;
			}
		};
		const onScroll = () => {
			if (!nearViewport) return;
			// Coalesce burst scroll events to one read per animation frame where rAF is async;
			// update synchronously in test environments without an active rAF scheduler.
			if (typeof requestAnimationFrame === 'function' && typeof window !== 'undefined' && !('happyDOM' in window)) {
				if (scrollFrame === undefined) scrollFrame = requestAnimationFrame(update);
			} else {
				update();
			}
		};
		const visibilityObserver =
			typeof IntersectionObserver !== 'undefined'
				? new IntersectionObserver(
						(entries) => {
							const visible = entries[0]?.isIntersecting ?? true;
							const woke = !nearViewport && visible;
							nearViewport = visible;
							if (woke) update();
						},
						{ root: root ?? null, rootMargin: '50% 0px 50% 0px' },
					)
				: undefined;
		visibilityObserver?.observe(floor);
		update();
		motion.addEventListener('change', update);
		viewport.addEventListener('scroll', onScroll, { passive: true });
		if (!root) window.addEventListener('resize', update);
		visualViewport?.addEventListener('resize', update);
		visualViewport?.addEventListener('scroll', onScroll, { passive: true });
		const stopRoot = observeSize(root ?? document.documentElement, update);
		const stopArtwork = observeSize(artwork, update);
		return () => {
			if (scrollFrame !== undefined) cancelAnimationFrame(scrollFrame);
			visibilityObserver?.disconnect();
			motion.removeEventListener('change', update);
			viewport.removeEventListener('scroll', onScroll);
			if (!root) window.removeEventListener('resize', update);
			visualViewport?.removeEventListener('resize', update);
			visualViewport?.removeEventListener('scroll', onScroll);
			stopRoot();
			stopArtwork();
		};
	});

	const OVERLAY_SELECTOR =
		'[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"], [data-bits-portal], [data-slot="sheet-content"], [data-slot="surface-rail"], [data-slot="site-header"], [popover]';
	const INTERACTIVE_SPACE_SELECTOR =
		'input, textarea, select, button, a, summary, [contenteditable], [role="button"], [role="checkbox"], [role="switch"], [role="slider"], [role="combobox"]';

	function open(): boolean {
		if (opened) return false;
		flushSync(() => (opened = true));
		return true;
	}

	function markPointer() {
		lastInteraction = 'pointer';
	}

	function openForFocus(event: FocusEvent) {
		const target = event.target;
		if (!ground || !(target instanceof Node)) return;
		// Clicking or tapping a footer link must never jump the layout away before click completes.
		if (lastInteraction === 'pointer') return;
		// Portaled menus, sheets, and listboxes mount at the end of document.body after the ground.
		// Focusing them must never freeze the scroll reveal on mobile or desktop.
		if (target instanceof Element && target.closest(OVERLAY_SELECTOR)) return;
		if (ground.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) {
			if (open() && target instanceof HTMLElement && typeof target.scrollIntoView === 'function') {
				const rect = target.getBoundingClientRect();
				if (rect.top < 0 || rect.bottom > window.innerHeight) {
					target.scrollIntoView({ block: 'center', behavior: 'instant' });
				}
			}
		}
	}

	function openForPageKeys(event: KeyboardEvent) {
		lastInteraction = 'keyboard';
		const target = event.target;
		if (target instanceof Element && target.closest(OVERLAY_SELECTOR)) return;
		if (event.key === 'End' || (event.key === 'ArrowDown' && event.metaKey)) {
			if (target instanceof Element && target.closest('input, textarea, [contenteditable]')) return;
			open();
		} else if (event.key === 'PageDown' || event.key === ' ') {
			if (event.key === ' ' && target instanceof Element && target.closest(INTERACTIVE_SPACE_SELECTOR)) return;
			const viewportHeight = revealRoot?.clientHeight ?? window.innerHeight;
			const rootTop = revealRoot?.getBoundingClientRect().top ?? 0;
			if (ground && ground.getBoundingClientRect().top - rootTop < 2 * viewportHeight) open();
		}
	}
</script>

<svelte:document onpointerdowncapture={markPointer} onfocusin={openForFocus} onkeydown={openForPageKeys} />

<div
	class="construction-ground"
	data-slot="construction-ground"
	style:--ground-progress={effectiveProgress}
	data-opened={opened || undefined}
>
	<div
		bind:this={ground}
		class="construction-ground-floor"
		data-slot="construction-ground-floor"
		style:--ground-progress={effectiveProgress}
		data-opened={opened || undefined}
		data-revealed={effectiveProgress === 0 ? 'false' : undefined}
		data-fixtures={fixtures ? true : undefined}
	>
		<div bind:this={stage} class="construction-ground-stage" data-slot="construction-ground-stage">
			<ConstructionProps {layout} {floodlight} {lighting} />
			{#if fixtures}
				<div class="construction-ground-fixtures" data-slot="construction-ground-fixtures">
					{@render fixtures()}
				</div>
			{/if}
		</div>
	</div>
</div>

<style>
	.construction-ground {
		--ground-height: var(--construction-ground-height, var(--size-construction-ground));
		position: relative;
		flex-shrink: 0;
		contain: layout style;
		/* Grow smoothly from 0px to full height as props rise so content and footer stay flush. */
		block-size: calc(var(--ground-height) * var(--ground-progress, 1));
	}
	@media (max-width: 767px) {
		.construction-ground {
			--ground-height: var(--construction-ground-height, var(--size-construction-ground-compact));
		}
	}
	.construction-ground-floor {
		position: absolute;
		inset: 0;
		overflow: clip;
	}
	.construction-ground-stage {
		position: absolute;
		inset-inline: 0;
		inset-block-start: 0;
		block-size: var(--ground-height);
		transform: translate3d(0, calc((var(--ground-progress, 1) - 1) * var(--ground-height)), 0);
	}
	.construction-ground-stage
		> :global([data-slot='construction-props'] :is([data-construction-prop] > svg, [data-construction-fixture] svg)) {
		transform: translate3d(0, calc((1 - var(--ground-progress, 1)) * 100%), 0);
	}
	.construction-ground-fixtures {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	@media (prefers-reduced-motion: no-preference) {
		.construction-ground-stage {
			will-change: transform;
		}
		.construction-ground-stage
			> :global([data-slot='construction-props'] :is([data-construction-prop] > svg, [data-construction-fixture] svg)) {
			will-change: transform, opacity;
			transition: opacity var(--duration-normal) var(--ease-out);
		}
		.construction-ground-floor[data-revealed='false']
			.construction-ground-stage
			> :global([data-slot='construction-props'] :is([data-construction-prop] > svg, [data-construction-fixture] svg)) {
			opacity: 0;
		}
	}
	/*
	 * With fixtures, clip-path replaces the vertical overflow clip so its top edge can move: from the
	 * ground's top at 80% of the reveal to the declared headroom above it at 100%. It also clips the
	 * sides and the ground line; overflow-x stays clipped so wide fixtures cannot scroll the page.
	 */
	.construction-ground-floor[data-fixtures] {
		overflow-y: visible;
		clip-path: inset(
			calc(
					-1 * var(--construction-ground-headroom, 0px) *
						clamp(0, (var(--ground-progress, 1) - 0.8) * 5, 1)
				)
				0 0
		);
	}
	/*
	 * Only fixtures use the headroom: each moving prop stays clipped at the ground's top, or one taller
	 * than the ground would show above it. Props stand on the ground line, and in inset() 100% is the
	 * prop's own height.
	 */
	.construction-ground-floor[data-fixtures]
		.construction-ground-stage
		> :global([data-slot='construction-props'] :is([data-construction-prop], [data-construction-fixture])) {
		clip-path: inset(calc(100% - var(--ground-height) * var(--ground-progress, 1)) -1px -1px);
	}
	@media (prefers-reduced-motion: reduce) {
		.construction-ground,
		.construction-ground-floor {
			--ground-progress: 1;
			--construction-progress: 1;
		}
		.construction-ground-stage {
			transform: none;
		}
		.construction-ground-stage
			> :global([data-slot='construction-props'] :is([data-construction-prop] > svg, [data-construction-fixture] svg)) {
			transform: none;
			opacity: 1;
			transition: none;
		}
		/* The ground is whole wherever the page is scrolled, so fixtures see a finished reveal. */
		.construction-ground-floor[data-fixtures] {
			clip-path: inset(calc(-1 * var(--construction-ground-headroom, 0px)) 0 0);
		}
		.construction-ground-fixtures {
			--ground-progress: 1;
		}
		.construction-ground-floor[data-fixtures]
			.construction-ground-stage
			> :global([data-slot='construction-props'] :is([data-construction-prop], [data-construction-fixture])) {
			clip-path: inset(calc(100% - var(--ground-height)) -1px -1px);
		}
	}
</style>
