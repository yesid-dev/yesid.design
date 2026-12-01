import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import Badge, { type BadgeSize, type BadgeVariant } from './badge/badge.svelte';
import Button, { type ButtonSize, type ButtonVariant } from './button/button.svelte';
import SheetContractFixture from './sheet/test-fixtures/SheetContractFixture.svelte';
import TabsClassFixture from './tabs/test-fixtures/TabsClassFixture.svelte';
import type { SheetSide } from './sheet/index.js';
import type { TabsListVariant } from './tabs/index.js';

afterEach(() => cleanup());

const DEAD_SHADCN_TOKEN = /^(?:has-data-\[icon=inline-|in-data-\[slot=button-group\]|(?:dark:)?aria-invalid:|data-active:)/;

const BUTTON_VARIANTS: readonly ButtonVariant[] = ['default', 'conversion', 'outline', 'ghost'];
const BUTTON_SIZES: readonly ButtonSize[] = ['default', 'sm', 'icon-tap', 'cta-sm', 'cta', 'cta-lg'];
const BADGE_VARIANTS: readonly BadgeVariant[] = ['default', 'destructive', 'outline', 'tag', 'tag-active', 'number'];
const BADGE_SIZES: readonly BadgeSize[] = ['default', 'xs', 'sm'];
const SHEET_SIDES: readonly SheetSide[] = ['bottom', 'right', 'center'];

describe('primitive class hygiene contracts', () => {
	it('Button variants inherit the base focus outline, name transitions explicitly, omit hover halos and drop dead shadcn selectors', () => {
		const retiredFocus = ['outline-none', 'focus-visible:border-ring', 'focus-visible:ring-ring/50', 'focus-visible:ring-3'];
		const retiredHalos = ['hover:shadow-glow-sm', 'hover:shadow-[0_0_6px_color-mix(in_srgb,var(--accent)_35%,transparent)]'];

		for (const variant of BUTTON_VARIANTS) {
			for (const size of BUTTON_SIZES) {
				const { container, unmount } = render(Button, { props: { variant, size } });
				const cls = container.firstElementChild?.className ?? '';
				const tokens = cls.split(/\s+/).filter(Boolean);

				for (const banned of [...retiredFocus, ...retiredHalos]) {
					expect(tokens).not.toContain(banned);
				}
				expect(tokens.filter((token) => DEAD_SHADCN_TOKEN.test(token))).toEqual([]);
				expect(cls).toContain('transition-[color,background-color,border-color,box-shadow,translate]');

				if (variant === 'outline') {
					expect(cls).toContain('aria-pressed:bg-primary');
					expect(cls).toContain('data-[active=true]:bg-primary');
				}
				if (variant === 'ghost') {
					expect(cls).toContain('aria-pressed:bg-primary');
					expect(cls).toContain('data-[active=true]:text-primary');
				}
				unmount();
			}
		}
	});

	it('Badge variants keep their surface vocabulary and drop dead shadcn selectors', () => {
		for (const variant of BADGE_VARIANTS) {
			for (const size of BADGE_SIZES) {
				const { container, unmount } = render(Badge, { props: { variant, size } });
				const cls = container.firstElementChild?.className ?? '';
				const tokens = cls.split(/\s+/).filter(Boolean);

				expect(tokens.filter((token) => DEAD_SHADCN_TOKEN.test(token))).toEqual([]);
				if (variant === 'number') {
					expect(tokens).toContain('rounded-full');
					expect(tokens).toContain('h-7');
					expect(tokens).toContain('w-7');
				}
				if (variant === 'tag-active') {
					expect(tokens).toContain('text-primary');
				}
				unmount();
			}
		}
	});

	it('Sheet presentations apply their shared layout classes and drop dead shadcn selectors', () => {
		for (const side of SHEET_SIDES) {
			const { unmount } = render(SheetContractFixture, { props: { showCloseButton: false, side } });
			const dialog = screen.getByRole('dialog');
			const tokens = dialog.className.split(/\s+/).filter(Boolean);

			expect(tokens).toContain(`sheet-${side}`);
			expect(tokens).toContain('fixed');
			expect(tokens.filter((token) => DEAD_SHADCN_TOKEN.test(token))).toEqual([]);
			unmount();
		}
	});

	it('preserves consolidated TabsList chrome and TabsTrigger 44px tap targets without dead data-active selectors', () => {
		const view = render(TabsClassFixture);
		const list = view.getByRole('tablist');
		expect(list.className).toContain('group/tabs-list');
		expect(list.className).toContain('border-border');
		expect(list.className).toContain('bg-card');

		const triggerCls = view.getByRole('tab').className;
		expect(triggerCls).toContain('min-h-[var(--size-tap-min)]');
		expect(triggerCls).toContain('gap-2');
		expect(triggerCls).toContain('group-data-[variant=default]/tabs-list:data-[state=active]:bg-primary');
		expect(triggerCls).toContain('group-data-[variant=default]/tabs-list:data-[state=active]:text-primary-foreground');
		expect(triggerCls).toContain('group-data-[variant=station]/tabs-list:rounded-none');
		expect(triggerCls.split(/\s+/).filter((token) => DEAD_SHADCN_TOKEN.test(token))).toEqual([]);
		view.unmount();

		const variants: readonly TabsListVariant[] = ['default', 'line', 'station'];
		for (const variant of variants) {
			const listRender = render(TabsClassFixture, { props: { variant } });
			const cls = listRender.getByRole('tablist').className;
			expect(cls).toContain('group/tabs-list');
			if (variant === 'line') {
				expect(cls).toContain('border-b');
				expect(cls).toContain('bg-transparent');
			} else if (variant === 'station') {
				expect(cls).toContain('station-tabs');
			} else {
				expect(cls).toContain('border-border');
				expect(cls).toContain('bg-card');
			}
			listRender.unmount();
		}
	});
});
