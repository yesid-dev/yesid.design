<!--
  Standard Live / Paused toggle (WCAG 2.2.2) built directly on the `Switch` primitive
  with a polite `role="status"` announcement when toggled. All copy is consumer-owned.
-->
<script lang="ts" module>
	export interface LivePauseSwitchLabels {
		/** Visible switch label (for example `"Pause live updates"`). */
		label: string;
		/** Visible state text when paused (`paused === true`). */
		paused: string;
		/** Visible state text when live (`paused === false`). */
		live: string;
		/** Polite status announcement emitted when paused becomes `true`. */
		pausedAnnouncement: string;
		/** Polite status announcement emitted when paused becomes `false`. */
		resumedAnnouncement: string;
	}

	export interface LivePauseSwitchProps {
		/** Whether live updates are currently paused. Supports `bind:paused`. */
		paused?: boolean;
		/** Callback invoked whenever the paused state toggles. */
		onPausedChange?: (paused: boolean) => void;
		/** Consumer-supplied visible and screen-reader labels. */
		labels: LivePauseSwitchLabels;
		disabled?: boolean;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';
	import { Switch } from '../primitives/switch/index.js';

	let {
		paused = $bindable(false),
		onPausedChange,
		labels,
		disabled = false,
		class: className,
	}: LivePauseSwitchProps = $props();

	let announcement = $state('');

	function handleCheckedChange(nextPaused: boolean): void {
		announcement = nextPaused ? labels.pausedAnnouncement : labels.resumedAnnouncement;
		onPausedChange?.(nextPaused);
	}
</script>

<div
	class={cn('live-pause-switch', className)}
	data-slot="live-pause-switch"
	data-paused={paused ? 'true' : 'false'}
>
	<Switch
		label={labels.label}
		stateLabels={{ on: labels.paused, off: labels.live }}
		bind:checked={paused}
		onCheckedChange={handleCheckedChange}
		{disabled}
		class="live-pause-switch-control"
	/>
	<p class="sr-only" role="status" aria-live="polite" data-slot="live-pause-status">
		{announcement}
	</p>
</div>

<style>
	.live-pause-switch {
		inline-size: 100%;
		min-inline-size: 0;
	}
	.live-pause-switch :global(.live-pause-switch-control) {
		inline-size: 100%;
		min-block-size: var(--size-tap-min);
	}
</style>
