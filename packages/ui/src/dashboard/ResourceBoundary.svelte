<!--
  Snippet router for asynchronous resource states: loading, error, empty, and ready.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type ResourceBoundaryStatus = 'loading' | 'error' | 'empty' | 'ready';

	export interface ResourceBoundaryProps<T = unknown> {
		/** Active lifecycle state to render. */
		status: ResourceBoundaryStatus;
		/** Resolved data passed to `ready` (or `children`) when `status === 'ready'`. */
		data?: T;
		/** Optional error value forwarded to the `error` snippet when `status === 'error'`. */
		cause?: unknown;
		/** Rendered when `status === 'loading'`. */
		loading?: Snippet;
		/** Rendered when `status === 'error'`. Receives `cause`. */
		error?: Snippet<[unknown]>;
		/** Rendered when `status === 'empty'`. */
		empty?: Snippet;
		/** Rendered when `status === 'ready'`. Receives `data`. */
		ready?: Snippet<[T]>;
		/** Default snippet fallback used when `status === 'ready'` and `ready` is omitted. */
		children?: Snippet<[T]>;
		class?: string;
	}
</script>

<script lang="ts" generics="T = unknown">
	import { cn } from '../cn/index.js';

	let {
		status,
		data,
		cause,
		loading,
		error,
		empty,
		ready,
		children,
		class: className,
	}: ResourceBoundaryProps<T> = $props();
</script>

<div
	class={cn(className ? className : 'contents')}
	data-slot="resource-boundary"
	data-status={status}
>
	{#if status === 'loading'}
		{@render loading?.()}
	{:else if status === 'error'}
		{@render error?.(cause)}
	{:else if status === 'empty'}
		{@render empty?.()}
	{:else if ready}
		{@render ready(data as T)}
	{:else if children}
		{@render children(data as T)}
	{/if}
</div>
