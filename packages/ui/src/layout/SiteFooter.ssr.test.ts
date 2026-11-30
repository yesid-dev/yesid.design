// @vitest-environment node
import { render } from 'svelte/server';
import { expect, it, vi } from 'vitest';
// The testing plugin resolves the client entry; server onMount is a no-op.
vi.mock('svelte', async (original) => ({ ...await original<object>(), onMount: () => {} }));
import SiteFooter from './test-fixtures/SiteFooterSsr.svelte';
const props = {};
it('omits empty status markup in server output', () => {
	const { body } = render(SiteFooter, { props });
	expect(body).not.toContain('status-dot');
	expect(body).not.toContain('footer-status-border');
	expect(body).not.toMatch(/\d{4}\.\d{2}\.\d{2}/);
});
it('renders the street edge by default and the hazard strip when asked, on the server too', () => {
	const street = render(SiteFooter, { props });
	expect(street.body).toContain('data-slot="footer-street-edge"');
	expect(street.body).not.toContain('data-slot="footer-hazard-edge"');
	const hazard = render(SiteFooter, { props: { edge: 'hazard' } });
	expect(hazard.body).toContain('data-slot="footer-hazard-edge"');
	expect(hazard.body).not.toContain('data-slot="footer-street-edge"');
	expect(hazard.body).toContain('repeating-linear-gradient');
});
