<!--
  Construction artwork ground above a footer (wraps ConstructionProps).

  The ground grows smoothly from 0px to its full height (`--size-construction-ground` on
  tablet/desktop, `--size-construction-ground-compact` at `--tablet-max`, overridable via
  `--construction-ground-height`) as the props rise out of the footer top, leaving zero blank gap
  above the footer before the reveal starts:
  - the stage stays at full `--ground-height` anchored to the bottom edge inside `overflow: clip`,
    so SVG props and background grids never scale or stretch;
  - the 0 -> 1 reveal is driven from the stable top edge (`floor.getBoundingClientRect().top`, which
    never shifts when the ground expands downward) with invariant full-expanded `scrollBottom`,
    starting when that top edge enters 95% of the viewport and completing over
    `min(viewportHeight * 0.25, max(48, fullScrollBottom - groundTopDoc - viewportHeight * 0.05))`;
  - height and moving props ease together between scroll steps under
    `prefers-reduced-motion: no-preference`;
  - focus landing after the ground, End, and Page Down / Space within two screens open the ground
    synchronously via flushSync (with no height transition) before the browser scrolls;
  - reduced motion and SSR/no-JS render full height with the props in place (`--ground-progress: 1`);
  - fixtures may stand up to `--construction-ground-headroom` (default 0) above the ground. That
    edge opens upward over the last fifth of the reveal. Moving props stay clipped at the ground's
    top. Inside fixtures, `--ground-progress` is the reveal from 0 to 1.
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
	let hydrated = $state(false);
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
		let lastGroundTopDoc = 0;
		const readViewportMetrics = () => {
			const viewportHeight =
				root?.clientHeight ??
				(visualViewport && visualViewport.height > 0
					? visualViewport.height
					: document.documentElement.clientHeight);
			const scrollTop = root ? root.scrollTop : window.scrollY + (visualViewport?.offsetTop ?? 0);
			const scrollBottom = root ? root.scrollHeight : document.documentElement.scrollHeight;
			return { viewportHeight, scrollTop, scrollBottom };
		};
		const update = () => {
			const { viewportHeight, scrollTop, scrollBottom } = readViewportMetrics();
			const viewportTop = root ? root.getBoundingClientRect().top + root.clientTop : (visualViewport?.offsetTop ?? 0);
			// Drive progress from the stable top edge (right below the last section/CTA) so expanding
			// the ground downward never moves the reference edge or oscillates scroll travel.
			const floorRect = floor.getBoundingClientRect();
			const edge = floorRect.top - viewportTop;
			const groundTopDoc = edge + scrollTop;
			lastGroundTopDoc = groundTopDoc;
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
			if (nearViewport) {
				update();
				return;
			}
			// An instant jump (such as scrollTo(0, scrollHeight) past a tall narrow-viewport footer,
			// or jumping back to top) can cross from below to above the IntersectionObserver margin
			// without ever triggering isIntersecting: true. Catch those jumps without forcing layout
			// reads on normal upper-page scrolls.
			const { viewportHeight, scrollTop, scrollBottom } = readViewportMetrics();
			const reachedEnd = progress < 1 && scrollBottom > viewportHeight && scrollTop + viewportHeight >= scrollBottom - 1;
			const crossedForward =
				progress < 1 && lastGroundTopDoc > viewportHeight && scrollTop + viewportHeight >= lastGroundTopDoc;
			const crossedBackward =
				progress > 0 && lastGroundTopDoc > viewportHeight && scrollTop + viewportHeight < lastGroundTopDoc;
			if (reachedEnd || crossedForward || crossedBackward) {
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
		// Enable height and prop transitions only after initial hydration paints the snapped SSR 1 -> 0 state.
		let readyFrame: number | undefined;
		if (typeof requestAnimationFrame === 'function') {
			readyFrame = requestAnimationFrame(() => {
				readyFrame = requestAnimationFrame(() => {
					readyFrame = undefined;
					hydrated = true;
				});
			});
		}
		motion.addEventListener('change', update);
		viewport.addEventListener('scroll', onScroll, { passive: true });
		if (!root) window.addEventListener('resize', update);
		visualViewport?.addEventListener('resize', update);
		visualViewport?.addEventListener('scroll', onScroll, { passive: true });
		const stopRoot = observeSize(root ?? document.documentElement, update);
		const stopArtwork = observeSize(artwork, update);
		return () => {
			if (readyFrame !== undefined) cancelAnimationFrame(readyFrame);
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

	let pointerActive = false;
	let mouseActive = false;
	const clearPointerState = () => {
		pointerActive = false;
		mouseActive = false;
	};

	$effect(() => {
		const onPointerDown = () => {
			pointerActive = true;
		};
		const onPointerUp = () => {
			pointerActive = false;
		};
		const onMouseDown = () => {
			mouseActive = true;
		};
		const onMouseUp = () => {
			mouseActive = false;
		};
		const opts: AddEventListenerOptions = { capture: true, passive: true };
		window.addEventListener('pointerdown', onPointerDown, opts);
		window.addEventListener('pointerup', onPointerUp, opts);
		window.addEventListener('pointercancel', clearPointerState, opts);
		window.addEventListener('mousedown', onMouseDown, opts);
		window.addEventListener('mouseup', onMouseUp, opts);
		window.addEventListener('dragstart', clearPointerState, opts);
		window.addEventListener('dragend', clearPointerState, opts);
		window.addEventListener('contextmenu', clearPointerState, opts);
		window.addEventListener('keydown', clearPointerState, opts);
		window.addEventListener('blur', clearPointerState);
		return () => {
			window.removeEventListener('pointerdown', onPointerDown, opts);
			window.removeEventListener('pointerup', onPointerUp, opts);
			window.removeEventListener('pointercancel', clearPointerState, opts);
			window.removeEventListener('mousedown', onMouseDown, opts);
			window.removeEventListener('mouseup', onMouseUp, opts);
			window.removeEventListener('dragstart', clearPointerState, opts);
			window.removeEventListener('dragend', clearPointerState, opts);
			window.removeEventListener('contextmenu', clearPointerState, opts);
			window.removeEventListener('keydown', clearPointerState, opts);
			window.removeEventListener('blur', clearPointerState);
			clearPointerState();
		};
	});

	function open(): boolean {
		if (opened) return false;
		flushSync(() => (opened = true));
		return true;
	}

	function openForFocus(event: FocusEvent) {
		// Pointer-initiated focus (mousedown/pointerdown on a footer link while progress < 1 or mid-transition)
		// must never snap block-size open before mouseup and yank the link out from under the cursor.
		if (pointerActive || mouseActive) return;
		const target = event.target;
		if (!ground || !(target instanceof Node)) return;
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
		clearPointerState();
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

<svelte:document onfocusin={openForFocus} onkeydown={openForPageKeys} />

<div
	class="construction-ground"
	data-slot="construction-ground"
	style:--ground-progress={effectiveProgress}
	data-hydrated={hydrated || undefined}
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
		/* Grow smoothly from 0px to full height as props rise so there is zero blank gap beforehand. */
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
		.construction-ground[data-hydrated='true']:not([data-opened='true']) {
			transition: block-size var(--duration-normal) var(--ease-out);
		}
		.construction-ground[data-hydrated='true']:not([data-opened='true']) .construction-ground-stage {
			will-change: transform;
			transition: transform var(--duration-normal) var(--ease-out);
		}
		.construction-ground[data-hydrated='true']:not([data-opened='true'])
			.construction-ground-stage
			> :global([data-slot='construction-props'] :is([data-construction-prop] > svg, [data-construction-fixture] svg)) {
			will-change: transform, opacity;
			transition:
				transform var(--duration-normal) var(--ease-out),
				opacity var(--duration-normal) var(--ease-out);
		}
		.construction-ground[data-hydrated='true']:not([data-opened='true'])
			.construction-ground-floor[data-fixtures],
		.construction-ground[data-hydrated='true']:not([data-opened='true'])
			.construction-ground-floor[data-fixtures]
			.construction-ground-stage
			> :global([data-slot='construction-props'] :is([data-construction-prop], [data-construction-fixture])) {
			transition: clip-path var(--duration-normal) var(--ease-out);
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
		.construction-ground {
			transition: none;
		}
		.construction-ground-stage {
			transform: none;
			transition: none;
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
			transition: none;
		}
		.construction-ground-fixtures {
			--ground-progress: 1;
		}
		.construction-ground-floor[data-fixtures]
			.construction-ground-stage
			> :global([data-slot='construction-props'] :is([data-construction-prop], [data-construction-fixture])) {
			clip-path: inset(calc(100% - var(--ground-height)) -1px -1px);
			transition: none;
		}
	}
</style>
