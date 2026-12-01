<!--
  Accessible loading spinner. Animates only while active and under
  prefers-reduced-motion: no-preference. Decorative when `label` is omitted;
  renders a polite status indicator when `label` is provided.
-->
<script lang="ts" module>
	export type LoadingSpinnerSize = 'sm' | 'md';

	export interface LoadingSpinnerProps {
		/** Spinner diameter preset. Defaults to `'sm'`. */
		size?: LoadingSpinnerSize;
		/** Whether loading animation is active. Defaults to `true`. */
		active?: boolean;
		/** Optional accessible label when rendered standalone without adjacent status text. */
		label?: string;
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../cn/index.js';

	let {
		size = 'sm',
		active = true,
		label,
		class: className,
	}: LoadingSpinnerProps = $props();
</script>

<span
	class={cn('loading-spinner', size === 'md' ? 'size-md' : 'size-sm', className)}
	data-slot="loading-spinner"
	data-size={size}
	data-active={active ? 'true' : 'false'}
	role={label ? 'status' : undefined}
	aria-label={label}
	aria-busy={label && active ? 'true' : undefined}
	aria-hidden={label ? undefined : 'true'}
>
	<svg viewBox="0 0 16 16" fill="none" focusable="false" aria-hidden="true">
		<circle class="spinner-track" cx="8" cy="8" r="6" />
		<path class="spinner-arc" d="M8 2a6 6 0 0 1 6 6" />
	</svg>
</span>

<style>
	.loading-spinner {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
		color: var(--muted-foreground);
	}
	.size-sm {
		inline-size: 0.875rem;
		block-size: 0.875rem;
	}
	.size-md {
		inline-size: 1rem;
		block-size: 1rem;
	}
	svg {
		display: block;
		inline-size: 100%;
		block-size: 100%;
	}
	.spinner-track {
		stroke: currentColor;
		stroke-opacity: 0.25;
		stroke-width: 2;
	}
	.spinner-arc {
		stroke: var(--primary);
		stroke-width: 2.25;
		stroke-linecap: round;
	}
	@media (prefers-reduced-motion: no-preference) {
		.loading-spinner[data-active='true'] svg {
			animation: dashboard-spinner-rotate 0.9s linear infinite;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.loading-spinner svg {
			animation: none;
		}
	}
	@keyframes dashboard-spinner-rotate {
		to {
			transform: rotate(360deg);
		}
	}
	@media (forced-colors: active) {
		.spinner-arc {
			stroke: CanvasText;
		}
	}
	@media print {
		.loading-spinner {
			display: none;
		}
	}
</style>
