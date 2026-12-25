import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import SheetContractFixture from './test-fixtures/SheetContractFixture.svelte';
import type { SheetContentProps, SheetSide } from './index.js';

afterEach(() => cleanup());

describe('Sheet content contract', () => {
	it.each([
		[undefined, 'sheet-bottom'],
		['bottom', 'sheet-bottom'],
		['right', 'sheet-right'],
		['center', 'sheet-center'],
	] as const)('applies the shared base.css presentation class for %j', (side, className) => {
		render(SheetContractFixture, { props: { showCloseButton: false, side } });
		const dialog = screen.getByRole('dialog');
		expect(dialog.classList.contains(className)).toBe(true);
		expect(dialog.classList.contains('fixed')).toBe(true);
		expect(dialog.classList.contains('motion-reduce:transition-none')).toBe(true);
	});

	it('wires sheet-bottom, sheet-right and sheet-center to the shared layout utilities in base.css', () => {
		const baseCss = readFileSync(resolve(import.meta.dirname, '../../../base.css'), 'utf8');
		expect(baseCss).toContain('.sheet-bottom { @apply sheet-bottom-layout; }');
		expect(baseCss).toContain('.sheet-right { @apply sheet-right-layout; }');
		expect(baseCss).toContain('.sheet-center { @apply sheet-center-layout; }');
	});

	it.each(['enter', 'exit'])('keeps the %s keyframes of tw-animate-css, without the filter', (name) => {
		const keyframes = (path: string) => {
			const css = readFileSync(resolve(import.meta.dirname, '../../..', path), 'utf8').replace(/\s+/g, '');
			const start = css.indexOf(`@keyframes${name}{`);
			expect(start, `${name} in ${path}`).toBeGreaterThan(-1);
			return css.slice(start, css.indexOf('}}', start) + 2);
		};
		const theirs = keyframes('node_modules/tw-animate-css/dist/tw-animate.css');
		expect(keyframes('base.css')).toBe(theirs.replace(/filter:[^;]+;/, ''));
	});

	it('renders both responsive presentations on the same dialog', () => {
		render(SheetContractFixture, {
			props: { showCloseButton: false, side: { base: 'right', md: 'center' } },
		});
		const dialog = screen.getByRole('dialog');
		expect(dialog.getAttribute('data-sheet-base')).toBe('right');
		expect(dialog.getAttribute('data-sheet-md')).toBe('center');
		expect(dialog.classList.contains('sheet-bottom')).toBe(false);
	});

	it('types the base and md sides and keeps detents exclusive to the bottom string side', () => {
		type Side = SheetContentProps['side'];
		expectTypeOf<'bottom' | 'right' | 'center'>().toExtend<SheetSide>();
		expectTypeOf<{ base: 'bottom'; md: 'center' }>().toExtend<Side>();
		expectTypeOf<'left'>().not.toExtend<Side>();
		expectTypeOf<{ md: 'center' }>().not.toExtend<Side>();
		expectTypeOf<{ base: 'bottom'; lg: 'center' }>().not.toExtend<Side>();
		expectTypeOf<{ base: 'bottom'; md: 'left' }>().not.toExtend<Side>();
		expectTypeOf<{ base: 'bottom'; md: undefined }>().not.toExtend<Side>();
		type DetentSide = Extract<SheetContentProps, { handleLabel: string }>['side'];
		expectTypeOf<DetentSide>().toEqualTypeOf<'bottom' | undefined>();
	});

	it('renders the body with the shared inset and forwards content and attributes', () => {
		render(SheetContractFixture, { props: { showCloseButton: false } });
		const body = screen.getByText('Fixture body');
		expect(body.classList.contains('px-4')).toBe(true);
		expect(body.classList.contains('py-2')).toBe(true);
		expect(body.id).toBe('fixture-body');
		expect(body.getAttribute('lang')).toBe('en');
	});

	it('omits the close button when the caller hides it without supplying copy', () => {
		render(SheetContractFixture, { props: { showCloseButton: false } });
		expect(screen.queryByRole('button')).toBeNull();
	});

	it('accepts caller-owned localized close copy', () => {
		render(SheetContractFixture, { props: { closeLabel: 'Fermer le panneau' } });
		expect(screen.getByText('Fermer le panneau')).toBeInTheDocument();
		expect(screen.queryByText('Close')).toBeNull();
	});

	it.each([
		['bottom'],
		['center'],
		[{ base: 'bottom', md: 'center' }],
	] as const)('renders a single top-right X close control for side %j when showCloseButton is true', (side) => {
		render(SheetContractFixture, { props: { showCloseButton: true, side, closeLabel: 'Close dialog' } });
		const dialog = screen.getByRole('dialog');
		const closeButton = screen.getByRole('button', { name: 'Close dialog' });
		expect(closeButton.dataset.slot).toBe('sheet-close');
		expect(closeButton.querySelector('svg')).not.toBeNull();
		expect(dialog.className).toContain('[&_[data-slot=sheet-header]]:pr-12');
	});

	it('tears down an open dismissible layer without stale reactive work', async () => {
		const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		try {
			render(SheetContractFixture, { props: { closeLabel: 'Fermer' } });
			cleanup();
			await new Promise((resolve) => setTimeout(resolve, 20));
			expect(warning).not.toHaveBeenCalled();
		} finally {
			warning.mockRestore();
		}
	});
});
