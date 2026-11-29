import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ProductFamilyFixture from './test-fixtures/ProductFamilyFixture.svelte';

afterEach(() => {
	cleanup();
	delete document.documentElement.dataset.family;
});

describe('ProductFamily register seam', () => {
	it('preserves standalone defaults when family is omitted', () => {
		const view = render(ProductFamilyFixture);

		expect(document.documentElement.dataset.family).toBeUndefined();
		expect(view.container.querySelector('[data-slot="page-sections"]')?.hasAttribute('data-family')).toBe(false);
		expect(view.container.querySelector('[data-slot="page-section-boundary"]')?.getAttribute('data-variant')).toBe('dimension');
		expect(view.container.querySelector('[data-slot="article-header"]')?.getAttribute('data-presentation')).toBe('expressive');
		expect(view.container.querySelector('[data-slot="detail-shell"] .detail-shell-tape')).not.toBeNull();
		expect(view.container.querySelector('[data-slot="listing-frame"]')?.getAttribute('data-presentation')).toBe('expressive');
		expect(view.container.querySelector('[data-slot="listing-frame"]')?.getAttribute('data-rule')).toBe('hazard');
		expect(view.container.querySelector('[data-slot="reading-frame-contents"]')?.classList.contains('reading-frame__contents--drawn')).toBe(false);
		expect(view.container.querySelector('[data-slot="footer-street-edge"]')).not.toBeNull();
	});

	it('applies app register defaults and syncs <html data-family="app">', () => {
		const view = render(ProductFamilyFixture, { props: { rootFamily: 'app' } });

		expect(document.documentElement.dataset.family).toBe('app');
		expect(view.container.querySelector('[data-slot="page-section-boundary"]')?.getAttribute('data-variant')).toBe('dimension');
		expect(view.container.querySelector('[data-slot="article-header"]')?.getAttribute('data-presentation')).toBe('reading');
		expect(view.container.querySelector('[data-slot="detail-shell-line"]')).not.toBeNull();
		expect(view.container.querySelector('[data-slot="listing-frame"]')?.getAttribute('data-presentation')).toBe('reading');
		expect(view.container.querySelector('[data-slot="listing-frame"]')?.getAttribute('data-rule')).toBe('line');
		expect(view.container.querySelector('[data-slot="reading-frame-contents"]')?.classList.contains('reading-frame__contents--drawn')).toBe(false);
		expect(view.container.querySelector('[data-slot="footer-street-edge"]')).toBeNull();
		expect(view.container.querySelector('[data-slot="footer-hazard-edge"]')).toBeNull();
	});

	it('applies marketing register defaults and syncs <html data-family="marketing">', () => {
		const view = render(ProductFamilyFixture, { props: { rootFamily: 'marketing' } });

		expect(document.documentElement.dataset.family).toBe('marketing');
		expect(view.container.querySelector('[data-slot="page-section-boundary"]')?.getAttribute('data-variant')).toBe('hand-drawn');
		expect(view.container.querySelector('[data-slot="article-header"]')?.getAttribute('data-presentation')).toBe('expressive');
		expect(view.container.querySelector('[data-slot="detail-shell"] .detail-shell-tape')).not.toBeNull();
		expect(view.container.querySelector('[data-slot="listing-frame"]')?.getAttribute('data-presentation')).toBe('expressive');
		expect(view.container.querySelector('[data-slot="listing-frame"]')?.getAttribute('data-rule')).toBe('hazard');
		expect(view.container.querySelector('[data-slot="reading-frame-contents"]')?.classList.contains('reading-frame__contents--drawn')).toBe(true);
		expect(view.container.querySelector('[data-slot="footer-street-edge"]')).not.toBeNull();
	});

	it('scopes a marketing subtree inside an app root without changing the app footer outside it', () => {
		const view = render(ProductFamilyFixture, {
			props: { rootFamily: 'app', scopedFamily: 'marketing' },
		});

		expect(document.documentElement.dataset.family).toBe('app');
		expect(view.container.querySelector('[data-slot="page-sections"]')?.getAttribute('data-family')).toBe('marketing');
		expect(view.container.querySelector('[data-slot="page-section-boundary"]')?.getAttribute('data-variant')).toBe('hand-drawn');
		expect(view.container.querySelector('[data-slot="article-header"]')?.getAttribute('data-presentation')).toBe('expressive');
		expect(view.container.querySelector('[data-slot="detail-shell"] .detail-shell-tape')).not.toBeNull();
		expect(view.container.querySelector('[data-slot="reading-frame-contents"]')?.classList.contains('reading-frame__contents--drawn')).toBe(true);
		// Outside the scoped PageSections, SiteFooter still inherits root app family.
		expect(view.container.querySelector('[data-slot="footer-street-edge"]')).toBeNull();
	});

	it('lets explicit per-module props override family and supports DetailFrame measure="story"', () => {
		const view = render(ProductFamilyFixture, {
			props: { rootFamily: 'app', explicitDetailRule: 'dimension', detailMeasure: 'story' },
		});

		expect(view.container.querySelector('[data-slot="detail-shell"] .detail-shell-dimension')).not.toBeNull();
		expect(view.container.querySelector('.detail-shell-grid--story')).not.toBeNull();
		expect(view.container.querySelector('.detail-shell-grid--measured')).toBeNull();
	});
});
