<script lang="ts" module>
	import { cn, twMergeConfig, type WithElementRef } from '../../cn/index.js';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import { tv } from 'tailwind-variants';

	// tv() runs its own tailwind-merge before cn() ever sees the classes - feed
	// it the same @theme vocabulary (via { twMergeConfig }) so brand font-size
	// utilities (text-body, text-small, ...) survive next to real color classes
	// and dataviz color names aren't misread as font-sizes.
	//
	// `conversion` is the yellow "talk to us" signage action: at most one per view, never data.
	// Call-to-action sizes lift 1px on hover. Hover never adds a halo (owner ruling, 15 November 2026).
	const buttonVariants = tv(
		{
			base: "rounded-lg border border-transparent bg-clip-padding text-sm font-medium active:not-aria-[haspopup]:translate-y-px [&_svg:not([class*='size-'])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-[color,background-color,border-color,box-shadow,translate] select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
			variants: {
				variant: {
					default:
						'bg-primary text-primary-foreground hover:bg-primary-hover [a]:hover:bg-primary/80',
					conversion: 'bg-accent text-signage-bg hover:bg-accent-hover [a]:hover:bg-accent-hover',
					outline:
						'border-border-subtle bg-transparent text-foreground hover:border-primary hover:text-primary aria-expanded:border-primary aria-expanded:text-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground data-[active=true]:border-primary data-[active=true]:bg-primary data-[active=true]:text-primary-foreground',
					ghost:
						'hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground data-[active=true]:bg-muted data-[active=true]:text-primary',
				},
				size: {
					default:
						'h-8 gap-2 px-3',
					sm: "h-7 gap-1.5 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] [&_svg:not([class*='size-'])]:size-3.5",
					'icon-tap': 'size-11',
					'cta-sm': 'gap-2 px-5 py-2.5 text-small font-semibold',
					cta: 'gap-2 px-6 py-3 text-body font-semibold',
					'cta-lg': 'gap-2 px-8 py-4 text-subheading font-semibold',
				},
			},
			compoundVariants: [
				{
					variant: ['default', 'conversion'],
					size: ['cta-sm', 'cta', 'cta-lg'],
					class: 'hover:-translate-y-px',
				},
			],
			defaultVariants: {
				variant: 'default',
				size: 'default',
			},
		},
		{ twMergeConfig },
	);

	export type ButtonVariant = 'default' | 'conversion' | 'outline' | 'ghost';
	export type ButtonSize = 'default' | 'sm' | 'icon-tap' | 'cta-sm' | 'cta' | 'cta-lg';

	type ButtonOwnProps = {
		variant?: ButtonVariant;
		size?: ButtonSize;
		/** Wraps labels and lets content determine the height. Defaults to false. */
		wrap?: boolean;
	};
	type ForbidProps<Keys extends PropertyKey> = { [Key in Keys]?: never };
	type AnchorOnlyProps = Exclude<keyof HTMLAnchorAttributes, keyof HTMLButtonAttributes>;
	type ButtonOnlyProps = Exclude<keyof HTMLButtonAttributes, keyof HTMLAnchorAttributes>;

	type ButtonElementProps =
		| (WithElementRef<HTMLButtonAttributes, HTMLButtonElement> &
				ForbidProps<Exclude<AnchorOnlyProps, 'href'>> & {
				href?: null | undefined;
		  })
		| (WithElementRef<HTMLAnchorAttributes, HTMLAnchorElement> &
				ForbidProps<Exclude<ButtonOnlyProps, 'disabled'>> & {
				href: string;
				disabled?: boolean;
		  });

	export type ButtonProps = ButtonOwnProps & ButtonElementProps;
</script>

<script lang="ts">
	// pressBounce is touch-only; pointer presses use the base active:translate-y-px, so no
	// .tap-press here (it would double the press).
	import { pressBounce } from '@yesid/motion/actions';

	let {
		class: className,
		variant = 'default',
		size = 'default',
		wrap = false,
		ref = $bindable(null),
		...elementProps
	}: ButtonProps = $props();
	const classes = $derived(cn(
		buttonVariants({ variant, size }),
		wrap && 'h-auto min-h-[var(--size-tap-min)] min-w-[var(--size-tap-min)] max-w-full shrink whitespace-normal py-2 [word-break:normal] [&>span]:min-w-0',
		className,
	));
</script>

<!--
  A wrapping label sits in a span. Text alone becomes one shrinkable flex item that breaks between words
  and inside a word only as a last resort. With element children (icons, plates, spans) the span is
  display: contents, so they stay the button's own flex items as before.
-->
{#snippet label(children: ButtonProps['children'])}
	{#if wrap}
		<span class="button-label" data-slot="button-label">{@render children?.()}</span>
	{:else}
		{@render children?.()}
	{/if}
{/snippet}

{#if elementProps.href != null}
	{@const { href, disabled, children, ...anchorProps } = elementProps}
	<a
		data-slot="button"
		{...anchorProps}
		bind:this={ref}
		class={classes}
		href={disabled ? undefined : href}
		aria-disabled={disabled || undefined}
		role={disabled ? 'link' : undefined}
		tabindex={disabled ? -1 : undefined}
		use:pressBounce
	>
		{@render label(children)}
	</a>
{:else}
	{@const { href: _href, type = 'button', disabled, children, ...buttonProps } = elementProps}
	<button
		data-slot="button"
		{...buttonProps}
		bind:this={ref}
		class={classes}
		{type}
		{disabled}
		use:pressBounce
	>
		{@render label(children)}
	</button>
{/if}

<style>
	.button-label {
		min-inline-size: 0;
		overflow-wrap: break-word;
	}
	.button-label:has(> :global(*)) {
		display: contents;
		overflow-wrap: anywhere;
	}
	.button-label:has(> :global(*)) > :global(span) {
		min-inline-size: 0;
	}
</style>
