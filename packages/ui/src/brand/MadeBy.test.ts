import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import MadeBy from './MadeBy.svelte';

afterEach(cleanup);

describe('MadeBy', () => {
	it.each([
		['en', 'Made by yesid.dev', 'yesid.dev (opens in a new tab)', 'https://yesid.dev'],
		['fr', 'Fait par yesid.dev', 'yesid.dev (s’ouvre dans un nouvel onglet)', 'https://yesid.dev/fr'],
	] as const)('says who made the product in %s, with one link to the house in that language', (locale, line, name, href) => {
		const view = render(MadeBy, { props: { locale } });
		expect(view.container.querySelector('p[data-slot="made-by"]')!.textContent!.trim()).toBe(line);
		expect(view.getAllByRole('link')).toHaveLength(1);
		const link = view.getByRole('link', { name });
		expect(link.textContent).toBe('yesid.dev');
		expect(link.getAttribute('href')).toBe(href);
		expect(link.getAttribute('target')).toBe('_blank');
	});

	it('lets the house site see which product a visit came from', () => {
		const view = render(MadeBy, { props: { locale: 'en' } });
		expect(view.getByRole('link').getAttribute('rel')).toBe('noopener');
	});

	it('passes a class and other attributes to the line', () => {
		const view = render(MadeBy, { props: { locale: 'en', class: 'mt-2', 'data-testid': 'credit' } });
		const line = view.getByTestId('credit');
		expect(line.dataset.slot).toBe('made-by');
		expect([...line.classList]).toEqual(expect.arrayContaining(['made-by', 'mt-2']));
	});
});
