<!--
  Tactile action button or link matching yesid.dev's physical signage style: solid card surface,
  top bevel catch-light, crisp brand hairline border, leading icon slot, 44px touch target floor,
  subtle hover lift and active press with zero hover halo, and prefers-reduced-motion safety.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import type { WithElementRef } from '../cn/index.js';

	export type ActionButtonTone = 'default' | 'confirmed' | 'accent';
	export type ActionButtonSize = 'default' | 'compact';

	type ActionButtonOwnProps = {
		/** Optional leading icon rendered at 16px beside the label. */
		icon?: Snippet;
		/** Semantic visual feedback state. Defaults to `'default'`. */
		tone?: ActionButtonTone;
		/** Padding and text scale; both keep the 44px tap target floor. */
		size?: ActionButtonSize;
		children: Snippet;
	};
	type ForbidProps<Keys extends PropertyKey> = { [Key in Keys]?: never };
	type AnchorOnlyProps = Exclude<keyof HTMLAnchorAttributes, keyof HTMLButtonAttributes>;
	type ButtonOnlyProps = Exclude<keyof HTMLButtonAttributes, keyof HTMLAnchorAttributes>;

	type ActionButtonElementProps =
		| (WithElementRef<Omit<HTMLButtonAttributes, 'children'>, HTMLButtonElement> &
				ForbidProps<Exclude<AnchorOnlyProps, 'href'>> & {
				href?: null | undefined;
		  })
		| (WithElementRef<Omit<HTMLAnchorAttributes, 'children'>, HTMLAnchorElement> &
				ForbidProps<Exclude<ButtonOnlyProps, 'disabled'>> & {
				href: string;
				disabled?: boolean;
		  });

	export type ActionButtonProps = ActionButtonOwnProps & ActionButtonElementProps;
</script>

<script lang="ts">
	import { pressBounce } from '@yesid/motion/actions';
	import { cn } from '../cn/index.js';

	let {
		icon,
		tone = 'default',
		size = 'default',
		class: className,
		ref = $bindable(null),
		children,
		...elementProps
	}: ActionButtonProps = $props();

	const classes = $derived(cn('action-button', `action-button--${size}`, className));
</script>

{#snippet inner()}
	{#if icon}
		<span class="action-button-icon" aria-hidden="true">
			{@render icon()}
		</span>
	{/if}
	<span class="action-button-label">
		{@render children()}
	</span>
{/snippet}

{#if elementProps.href != null}
	{@const { href, disabled, ...anchorProps } = elementProps}
	<a
		data-slot="action-button"
		data-tone={tone}
		data-size={size}
		{...anchorProps}
		bind:this={ref}
		class={classes}
		href={disabled ? undefined : href}
		aria-disabled={disabled || undefined}
		role={disabled ? 'link' : undefined}
		tabindex={disabled ? -1 : undefined}
		use:pressBounce
	>
		{@render inner()}
	</a>
{:else}
	{@const { href: _href, type = 'button', disabled, ...buttonProps } = elementProps}
	<button
		data-slot="action-button"
		data-tone={tone}
		data-size={size}
		{...buttonProps}
		bind:this={ref}
		class={classes}
		{type}
		{disabled}
		use:pressBounce
	>
		{@render inner()}
	</button>
{/if}

<style>
	.action-button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-block-size: var(--size-tap-min);
		min-inline-size: var(--size-tap-min);
		max-inline-size: 100%;
		padding: 0.5rem 0.875rem;
		border: 1px solid var(--border-brand);
		border-radius: var(--radius-md);
		background: var(--card);
		color: var(--foreground);
		box-shadow: inset 0 1px 0 var(--edge-highlight);
		font-family: var(--action-bar-font, var(--font-mono));
		font-size: var(--text-control);
		font-weight: 500;
		line-height: 1.25;
		text-decoration: none;
		cursor: pointer;
		user-select: none;
		touch-action: manipulation;
		transition:
			color var(--duration-fast) var(--ease-default),
			background-color var(--duration-fast) var(--ease-default),
			border-color var(--duration-fast) var(--ease-default),
			transform var(--duration-instant) var(--ease-out);
	}
	.action-button--compact {
		gap: 0.375rem;
		padding: 0.375rem 0.75rem;
		font-size: var(--text-caption);
	}
	.action-button-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
		inline-size: 1rem;
		block-size: 1rem;
		color: var(--muted-foreground);
		transition:
			color var(--duration-fast) var(--ease-default),
			transform var(--duration-fast) var(--ease-out);
	}
	.action-button-icon :global(svg) {
		inline-size: 1rem;
		block-size: 1rem;
		pointer-events: none;
		flex-shrink: 0;
	}
	.action-button-label {
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}
	.action-button:hover:not(:disabled, [aria-disabled='true']),
	.action-button[aria-expanded='true'] {
		border-color: var(--primary);
		color: var(--primary);
		background: color-mix(in srgb, var(--primary) 6%, var(--card));
	}
	.action-button:hover:not(:disabled, [aria-disabled='true']) .action-button-icon,
	.action-button[aria-expanded='true'] .action-button-icon {
		color: var(--primary);
	}
	@media (hover: hover) and (prefers-reduced-motion: no-preference) {
		.action-button:hover:not(:disabled, [aria-disabled='true']) {
			transform: translateY(-1px);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.action-button:active:not(:disabled, [aria-disabled='true'], [aria-haspopup]) {
			transform: translateY(1px);
		}
	}
	.action-button[data-tone='accent'] {
		border-color: var(--primary);
		color: var(--primary);
		background: color-mix(in srgb, var(--primary) 8%, var(--card));
	}
	.action-button[data-tone='accent'] .action-button-icon {
		color: var(--primary);
	}
	.action-button[data-tone='confirmed'],
	.action-button[data-tone='confirmed']:hover:not(:disabled, [aria-disabled='true']) {
		border-color: var(--success);
		color: var(--success);
		background: color-mix(in srgb, var(--success) 10%, var(--card));
	}
	.action-button[data-tone='confirmed'] .action-button-icon,
	.action-button[data-tone='confirmed']:hover:not(:disabled, [aria-disabled='true']) .action-button-icon {
		color: var(--success);
	}
	.action-button:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
	.action-button:disabled,
	.action-button[aria-disabled='true'] {
		opacity: 0.5;
		pointer-events: none;
		cursor: default;
	}
	@media (prefers-reduced-motion: reduce) {
		.action-button,
		.action-button-icon {
			transition: none;
			transform: none;
		}
	}
</style>
