// @vitest-environment node
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import ProductFamilyFixture from './test-fixtures/ProductFamilyFixture.svelte';

vi.mock('svelte', async (importOriginal) => {
	const server = '../../node_modules/svelte/src/index-server.js';
	return { ...(await importOriginal<typeof import('svelte')>()), ...(await import(/* @vite-ignore */ server)) };
});

describe('ProductFamily SSR propagation', () => {
	it('renders app register defaults on the server and lets a nested marketing subtree override them', () => {
		const { body } = render(ProductFamilyFixture, {
			props: { rootFamily: 'app', scopedFamily: 'marketing' },
		});

		expect(body).toContain('data-family="marketing"');
		expect(body).toContain('data-variant="hand-drawn"');
		expect(body).toContain('data-presentation="expressive"');
		expect(body).not.toContain('data-slot="footer-street-edge"');
	});

	it('renders app register defaults when SiteRoot sets family="app"', () => {
		const { body } = render(ProductFamilyFixture, {
			props: { rootFamily: 'app' },
		});

		expect(body).toContain('data-variant="dimension"');
		expect(body).toContain('data-presentation="reading"');
		expect(body).toContain('data-slot="detail-shell-line"');
		expect(body).not.toContain('data-slot="footer-street-edge"');
	});
});
