import { render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import ChevronToggle from './ChevronToggle.svelte';

describe('ChevronToggle', () => {
	it('renders a stroked chevron SVG rather than a filled triangle', () => {
		const { container } = render(ChevronToggle, { props: { open: false } });
		const svg = container.querySelector('svg');
		expect(svg).toBeTruthy();
		expect(svg?.getAttribute('fill')).toBe('none');
		expect(svg?.getAttribute('stroke')).toBe('currentColor');
		expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24');
		expect(svg?.querySelector('path')?.getAttribute('d')).toBe('m9 18 6-6-6-6');
	});

	it('renders the downward chevron path when direction="down"', () => {
		const { container } = render(ChevronToggle, { props: { open: false, direction: 'down' } });
		const svg = container.querySelector('svg');
		expect(svg?.getAttribute('data-direction')).toBe('down');
		expect(svg?.classList.contains('chevron-down')).toBe(true);
		expect(svg?.querySelector('path')?.getAttribute('d')).toBe('m6 9 6 6 6-6');
	});

	it.each([true, false])('reports open=%s as its data-state', (open) => {
		const { container } = render(ChevronToggle, { props: { open } });
		expect(container.querySelector('svg')?.getAttribute('data-state')).toBe(open ? 'open' : 'closed');
	});

	it('is decorative and forwards SVG attributes', () => {
		const { container } = render(ChevronToggle, {
			props: { open: false, 'data-testid': 'chevron', 'aria-hidden': false },
		});
		const svg = container.querySelector('[data-testid="chevron"]');
		expect(svg?.getAttribute('aria-hidden')).toBe('true');
	});
});
