// @vitest-environment node
import { render } from 'svelte/server';
import { expect, it, vi } from 'vitest';
import SiteHeader from './SiteHeader.svelte';
import { createNavigationLifecycle } from '../brand/navigation-lifecycle.js';
import { fakeRouter } from '../brand/test-fixtures/fake-router.js';

vi.mock('svelte', async (importOriginal) => {
	const server = '../../node_modules/svelte/src/index-server.js';
	return { ...(await importOriginal<typeof import('svelte')>()), ...(await import(/* @vite-ignore */ server)) };
});

it('sends the referrer only from the external items that ask for it before the page hydrates', () => {
	const { body } = render(SiteHeader, {
		props: {
			navigation: createNavigationLifecycle(fakeRouter().router),
			home: '/',
			links: [],
			menuItems: [
				{ href: '/a', label: 'A', sendReferrer: true },
				{ href: 'https://example.com', label: 'Out', external: true },
				{ href: 'https://example.org', label: 'House', external: true, sendReferrer: true },
			],
			labels: { openMenu: 'Open menu', closeMenu: 'Close menu', menu: 'Site menu', theme: 'Dark theme', menuFooter: '', skipToContent: 'Jump to the page' },
			language: { locale: 'en', locales: ['en'], href: (next: string) => `/${next}`, label: 'Language', names: { en: 'English' } },
		},
	});
	const link = (href: string) => body.match(new RegExp(`<a[^>]*href="${href}"[^>]*>`))?.[0];
	expect(link('/a')).toBeDefined();
	expect(link('/a')).not.toContain('rel=');
	expect(link('https://example.com')).toContain('rel="noopener noreferrer"');
	expect(link('https://example.org')).toContain('rel="noopener"');
});
