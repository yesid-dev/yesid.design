import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { render } from '@testing-library/svelte';
import { buttonVariants } from './button/button.svelte';
import { badgeVariants } from './badge/badge.svelte';
import { tabsListVariants } from './tabs/tabs-list.svelte';
import { sheetVariants } from './sheet/sheet-content.svelte';
import TabsClassFixture from './tabs/test-fixtures/TabsClassFixture.svelte';

const families = { button: buttonVariants, badge: badgeVariants, tabs: tabsListVariants, sheet: sheetVariants };
const evidenceUrl = resolve('../../docs/evidence/deepen-primitive-classes.json');
type Row = { family: keyof typeof families; props: Record<string, string>; before: string; after: string; removed: string[] };

function combinations(variants: Record<string, Record<string, unknown>>): Record<string, string>[] {
	return Object.entries(variants).reduce<Record<string, string>[]>((rows, [key, values]) =>
		rows.flatMap((row) => Object.keys(values).map((value) => ({ ...row, [key]: value }))), [{}]);
}

it('preserves every retained computed class string except enumerated owner rulings', () => {
	const baseline = JSON.parse(readFileSync(evidenceUrl, 'utf8')) as Row[];
	for (const [family, variants] of Object.entries(families)) {
		for (const props of [{}, ...combinations(variants.variants)]) {
			// Center sheet and station tabs were added after this baseline.
			if (family === 'sheet' && props.side === 'center') continue;
			if (family === 'tabs' && props.variant === 'station') continue;
			const row = baseline.find((row) => row.family === family && JSON.stringify(row.props) === JSON.stringify(props));
			expect(row, `${family} ${JSON.stringify(props)} has a baseline`).toBeDefined();
			const expected = row!.before.split(' ').filter((token) => !/^(?:has-data-\[icon=inline-|in-data-\[slot=button-group\]|(?:dark:)?aria-invalid:)/.test(token)).join(' ');
			expect(row!.after).toBe(expected);
			// Owner ruling, 2026-11-30 (UI consolidation): TabsList uses bordered card pill chrome on default
			// and crisp bottom border on line, and Button adds unified aria-pressed / data-active states and
			// standardized icon-to-label gaps.
			if (family === 'tabs') {
				const actual = variants(props);
				expect(actual).toContain('group/tabs-list');
				if (props.variant === 'line') {
					expect(actual).toContain('border-b');
					expect(actual).toContain('bg-transparent');
				} else {
					expect(actual).toContain('border-border');
					expect(actual).toContain('bg-card');
				}
				continue;
			}
			// Keep the historical cleanup evidence; Button now inherits the base focus outline, names its
			// transitions explicitly, and adds unified pressed/active states and icon spacing.
			const retiredButtonFocus = ['outline-none', 'focus-visible:border-ring', 'focus-visible:ring-ring/50', 'focus-visible:ring-3'];
			// Owner ruling, 15 November 2026: hover never adds a halo, so the default and conversion
			// call-to-action glows are retired. The 1px hover lift stays.
			const retiredHoverHalos = ['hover:shadow-glow-sm', 'hover:shadow-[0_0_6px_color-mix(in_srgb,var(--accent)_35%,transparent)]'];
			if (family === 'button') {
				const actual = variants(props);
				for (const token of [...retiredButtonFocus, ...retiredHoverHalos]) {
					expect(actual).not.toContain(token);
				}
				expect(actual).toContain('transition-[color,background-color,border-color,box-shadow,translate]');
				if (props.variant === 'outline') {
					expect(actual).toContain('aria-pressed:bg-primary');
					expect(actual).toContain('data-[active=true]:bg-primary');
				}
				if (props.variant === 'ghost') {
					expect(actual).toContain('aria-pressed:bg-primary');
					expect(actual).toContain('data-[active=true]:text-primary');
				}
				continue;
			}
			expect(variants(props), `${family} ${JSON.stringify(props)}`).toBe(row!.after);
		}
	}
});

it('preserves consolidated Tabs trigger classes with 44px tap targets and primary active pill fill', () => {
	const baseline = JSON.parse(readFileSync(resolve('../../docs/evidence/deepen-tabs-trigger-classes.json'), 'utf8')) as { before: string; after: string; removed: string[] };
	expect(baseline.after).toBe(baseline.before.split(' ').filter((token) => !baseline.removed.includes(token)).join(' '));
	const view = render(TabsClassFixture);
	const cls = view.getByRole('tab').className;
	expect(cls).toContain('min-h-[var(--size-tap-min)]');
	expect(cls).toContain('gap-2');
	expect(cls).toContain('group-data-[variant=default]/tabs-list:data-[state=active]:bg-primary');
	expect(cls).toContain('group-data-[variant=default]/tabs-list:data-[state=active]:text-primary-foreground');
	expect(cls).toContain('group-data-[variant=station]/tabs-list:rounded-none');
	for (const removed of baseline.removed) {
		expect(cls).not.toContain(removed);
	}
});
