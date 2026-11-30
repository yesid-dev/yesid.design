<!--
  Subtle bottom overflow fade for scrolling panels. Sticks to the bottom edge without
  adding height and disappears once the end of the scroll region is in view.
-->
<script lang="ts" module>
	export interface ScrollCueProps {
		/** CSS color or token for the opaque edge of the fade. Defaults to `var(--background)`. */
		fadeTo?: string;
		/** Optional explicit scroll container; otherwise detects the nearest scrollable ancestor. */
		target?: HTMLElement | null;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';

	let {
		fadeTo = 'var(--background)',
		target = null,
		class: className,
	}: ScrollCueProps = $props();

	let cueEl = $state<HTMLDivElement | null>(null);
	let more = $state(false);

	function findScroller(from: HTMLElement): HTMLElement | null {
		for (let el = from.parentElement; el; el = el.parentElement) {
			const { overflowY } = getComputedStyle(el);
			if (overflowY === 'auto' || overflowY === 'scroll') return el;
		}
		return null;
	}

	$effect(() => {
		const panel = target ?? (cueEl ? findScroller(cueEl) : null);
		if (!panel) {
			more = false;
			return;
		}
		const update = () => {
			more = panel.scrollTop + panel.clientHeight < panel.scrollHeight - 1;
		};
		update();
		panel.addEventListener('scroll', update, { passive: true });
		let resize: ResizeObserver | undefined;
		if (typeof ResizeObserver !== 'undefined') {
			resize = new ResizeObserver(update);
			resize.observe(panel);
			for (const child of panel.children) resize.observe(child);
		}
		return () => {
			panel.removeEventListener('scroll', update);
			resize?.disconnect();
		};
	});
</script>

<div
	bind:this={cueEl}
	class={cn('scroll-cue', className)}
	style:--scroll-cue-fade={fadeTo}
	data-slot="scroll-cue"
	data-more={more ? 'true' : undefined}
	aria-hidden="true"
></div>

<style>
	.scroll-cue {
		position: sticky;
		inset-block-end: 0;
		block-size: 2rem;
		margin-block-start: calc(-2rem - var(--surface-rail-gap, 0px));
		pointer-events: none;
		opacity: 0;
		background: linear-gradient(to bottom, transparent, var(--scroll-cue-fade, var(--background)));
		transition: opacity var(--duration-fast) var(--ease-default);
	}
	.scroll-cue[data-more='true'] {
		opacity: 1;
	}
	@media (prefers-reduced-motion: reduce) {
		.scroll-cue {
			transition: none;
		}
	}
</style>
