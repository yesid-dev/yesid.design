import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ScrollArea from './scroll-area.svelte';

afterEach(() => cleanup());

describe('ScrollArea keyboard and brand scrollbar contract', () => {
	it('makes the scrollable viewport keyboard focusable', () => {
		const { container } = render(ScrollArea);
		const viewport = container.querySelector('[data-slot="scroll-area-viewport"]');

		expect(viewport?.getAttribute('tabindex')).toBe('0');
	});

	it('styles root, descendant, and forced-colors scrollbars consistently in base.css', () => {
		const baseCss = readFileSync(resolve(import.meta.dirname, '../../../base.css'), 'utf8');

		expect(baseCss).toMatch(
			/:root,\s*\*\s*\{[\s\S]*scrollbar-color:\s*color-mix\(in srgb,\s*var\(--primary\)/,
		);
		expect(baseCss).toMatch(
			/\[data-theme="light"\],\s*\[data-theme="light"\] \*,\s*\.theme-light,\s*\.theme-light \*[\s\S]*scrollbar-color:\s*color-mix\(in srgb,\s*var\(--primary\)/,
		);
		expect(baseCss).toMatch(/@media \(forced-colors: active\)\s*\{\s*:root,\s*\*\s*\{\s*scrollbar-color:\s*auto;/);
	});
});
