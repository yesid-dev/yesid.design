import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { compile } from 'svelte/compiler';
import { describe, expect, it } from 'vitest';

const packageRoot = resolve(import.meta.dirname, '..');

function compileComponentCss(relativePath: string): string {
	const source = readFileSync(resolve(packageRoot, relativePath), 'utf8');
	return compile(source, { filename: relativePath, css: 'external' })
		.css!.code.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/:where\(\.svelte-[\w-]+\)|\.svelte-[\w-]+/g, '');
}

describe('text-wrap policy', () => {
	it('sets zero-specificity text-wrap: pretty on body and h1-h6 inside @layer base in base.css', () => {
		const baseCss = readFileSync(resolve(packageRoot, 'base.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
		const baseLayer = /@layer\s+base\s*\{([\s\S]*?)\n\}/.exec(baseCss)?.[1] ?? '';

		expect(baseLayer).toMatch(/:where\(body,\s*h1,\s*h2,\s*h3,\s*h4,\s*h5,\s*h6\)\s*\{[^}]*text-wrap:\s*pretty;/);
		expect(baseLayer).toMatch(/:where\(textarea\)\s*\{[^}]*text-wrap:\s*stable;/);
		expect(baseCss).not.toMatch(/text-wrap:\s*balance/);
	});

	it.each([
		['src/brand/SectionCard.svelte', '.section-title--article-summary'],
		['src/layout/ArticleHeader.svelte', '.article-header--reading .header__title'],
		['src/layout/ListingFrame.svelte', '.listing-heading'],
		['src/layout/ReadingFrame.svelte', '.reading-frame__title'],
	] as const)('%s uses text-wrap: pretty on %s and no text-wrap: balance', (file, selector) => {
		const css = compileComponentCss(file);
		const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel = '', body = '']) => ({
			selector: sel.trim(),
			body,
		}));
		const match = rules.find((rule) => rule.selector.includes(selector) && rule.body.includes('text-wrap:'));

		expect(match?.body, `${file} ${selector}`).toContain('text-wrap: pretty');
		expect(css, file).not.toMatch(/text-wrap:\s*balance/);
	});

	it('uses text-wrap: pretty on ReadingFrame body h2 headings', () => {
		const css = compileComponentCss('src/layout/ReadingFrame.svelte');
		expect(css).toMatch(/\.reading-frame__body\s+:where\(h2\)\s*\{[^}]*text-wrap:\s*pretty;/);
	});
});
