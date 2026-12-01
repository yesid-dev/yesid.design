<!--
  Live or record freshness indicator built on `Stamp`, with an optional detail hint
  and trailing action slot.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { StampProps } from '../brand/index.js';

	export interface FreshnessStampProps extends StampProps {
		/** Optional muted detail text displayed alongside the stamp. */
		detail?: string;
		/** Optional tooltip hint describing the freshness indicator. */
		hint?: string;
		/** Optional trailing snippet (such as an inline refresh trigger). */
		trailing?: Snippet;
		class?: string;
	}
</script>

<script lang="ts">
	import { Stamp } from '../brand/index.js';
	import { cn } from '../cn/index.js';

	let {
		kind,
		label,
		updatedAt,
		agoLabel,
		late = false,
		paused = false,
		reserveHeight = true,
		detail,
		hint,
		trailing,
		class: className,
	}: FreshnessStampProps = $props();
</script>

<div
	class={cn('freshness-stamp', className)}
	data-slot="freshness-stamp"
	data-kind={kind}
	data-late={kind === 'live' && late && !paused ? 'true' : undefined}
	data-paused={kind === 'live' && paused ? 'true' : undefined}
	title={hint}
>
	<Stamp {kind} {label} {updatedAt} {agoLabel} {late} {paused} {reserveHeight} />
	{#if detail}
		<span class="freshness-stamp-detail" data-slot="freshness-stamp-detail">{detail}</span>
	{/if}
	{#if trailing}
		<span class="freshness-stamp-trailing">{@render trailing()}</span>
	{/if}
</div>

<style>
	.freshness-stamp {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.375rem 0.625rem;
		min-inline-size: 0;
		max-inline-size: 100%;
	}
	.freshness-stamp-detail {
		min-inline-size: 0;
		color: var(--muted-foreground);
		font-size: var(--text-caption);
		line-height: 1.4;
		overflow-wrap: anywhere;
	}
	.freshness-stamp-trailing {
		display: inline-flex;
		align-items: center;
		flex: none;
	}
</style>
