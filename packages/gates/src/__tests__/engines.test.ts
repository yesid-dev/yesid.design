// Frozen fixture self-tests prove each neutral engine catches its violation
// class and honors its allowlist or exemption contract.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';

import {
	ADHOC_DIALOG_ROLE_PATTERN,
	LEGACY_CHEVRON_PATH_PATTERN,
	styleRegressionViolations,
	uiConsolidationViolations,
} from '../engines/styleRegressions.js';
import { brandHexViolations, buildBrandHexPattern } from '../engines/brandHex.js';
import { datavizViolations } from '../engines/datavizDoctrine.js';
import { tvOnlyInUiViolations } from '../engines/tvOnlyInUi.js';
import { collectTextFiles } from '../engines/walk.js';
import { ratio } from '../engines/contrastPairs.js';
import { blankComments } from '../engines/comments.js';
import { FROZEN_BRAND_HEXES, FROZEN_FORBIDDEN } from './fixtures/neutral-policy.js';

let root: string;

beforeAll(() => {
	root = mkdtempSync(join(tmpdir(), 'gate-engines-'));
	mkdirSync(join(root, 'lib/components/ui/button'), { recursive: true });
	mkdirSync(join(root, 'lib/components/dataviz'), { recursive: true });
	mkdirSync(join(root, 'lib/styles'), { recursive: true });

	// styleRegressions + brandHex fixtures
	writeFileSync(join(root, 'Bad.svelte'), '<div class="bg-legacy text-foreground"></div>\n');
	writeFileSync(join(root, 'Good.svelte'), '<div class="bg-card text-foreground"></div>\n');
	for (const name of ['GlobalA.probe', 'GlobalB.probe', 'GlobalC.probe']) {
		writeFileSync(join(root, name), 'legacy legacy\n');
	}
	writeFileSync(
		join(root, 'RawHex.svelte'),
		'<div style="color: #123ABC"></div>\n<!-- #FEDCBA named in a comment: must NOT trip -->\n',
	);
	writeFileSync(join(root, 'lib/styles/tokens.css'), ':root { --primary: #123ABC; }\n');
	// tvOnlyInUi fixtures
	writeFileSync(
		join(root, 'lib/components/ui/button/button.svelte'),
		"<script>import { tv } from 'tailwind-variants';</script>\n",
	);
	writeFileSync(
		join(root, 'Feature.svelte'),
		"<script>import { tv } from 'tailwind-variants';</script>\n",
	);
	writeFileSync(
		join(root, 'TypeOnly.svelte'),
		"<script lang=\"ts\">import type { VariantProps } from 'tailwind-variants';</script>\n",
	);
});

afterAll(() => {
	rmSync(root, { recursive: true, force: true });
});

describe('styleRegressions engine', () => {
	it('catches forbidden utilities without leaking RegExp state across files', () => {
		const results = styleRegressionViolations({ root, forbidden: FROZEN_FORBIDDEN });
		expect(results).toHaveLength(1);
		expect(results[0]?.hits).toEqual(['src/Bad.svelte']);

		const slashRoot = styleRegressionViolations({ root: `${root}${sep}`, forbidden: FROZEN_FORBIDDEN });
		expect(slashRoot[0]?.hits).toEqual(['src/Bad.svelte']);

		const globalPattern = /legacy/gu;
		globalPattern.lastIndex = 4;
		expect(
			styleRegressionViolations({
				root,
				extensions: ['.probe'],
				forbidden: [{ pattern: globalPattern, reason: 'legacy marker is forbidden' }],
			}),
		).toEqual([
			{
				pattern: globalPattern,
				reason: 'legacy marker is forbidden',
				hits: ['src/GlobalA.probe', 'src/GlobalB.probe', 'src/GlobalC.probe'],
			},
		]);
		expect(globalPattern.lastIndex).toBe(4);
	});

	it('catches legacy solid-triangle chevron paths and ad-hoc role="dialog" while honoring allowlists and test fixtures', () => {
		const driftRoot = mkdtempSync(join(tmpdir(), 'gate-consolidation-'));
		try {
			mkdirSync(join(driftRoot, 'lib/ui/sheet'), { recursive: true });
			mkdirSync(join(driftRoot, 'lib/test-fixtures'), { recursive: true });
			mkdirSync(join(driftRoot, 'lib/__tests__'), { recursive: true });

			writeFileSync(
				join(driftRoot, 'LegacyChevron.svelte'),
				'<svg viewBox="0 0 20 20"><path d="M8 4l7 6-7 6V4z" /></svg>\n',
			);
			writeFileSync(
				join(driftRoot, 'AdhocDialog.svelte'),
				'<div role="dialog" aria-modal="true">Modal</div>\n',
			);
			writeFileSync(
				join(driftRoot, 'SingleQuotedDialog.svelte'),
				"<div role='dialog'>Modal</div>\n",
			);
			writeFileSync(
				join(driftRoot, 'AllowedDialog.svelte'),
				'<div role="dialog">Explicitly allowlisted</div>\n',
			);
			writeFileSync(
				join(driftRoot, 'CommentedOnly.svelte'),
				'<!-- never use M8 4l7 6-7 6V4z or role="dialog" directly -->\n<div class="bg-card"></div>\n',
			);
			writeFileSync(
				join(driftRoot, 'lib/ui/sheet/SheetContent.svelte'),
				'<div role="dialog">Sheet primitive</div>\n',
			);
			writeFileSync(
				join(driftRoot, 'lib/test-fixtures/DialogFixture.svelte'),
				'<svg><path d="M8 4l7 6-7 6V4z" /></svg><div role="dialog"></div>\n',
			);
			writeFileSync(
				join(driftRoot, 'lib/__tests__/Harness.svelte'),
				'<div role="dialog"></div>\n',
			);
			writeFileSync(
				join(driftRoot, 'Modal.test.svelte'),
				'<div role="dialog"></div>\n',
			);

			// Backwards compatibility: without consolidation enabled, only caller forbidden rules run.
			const legacyOnly = styleRegressionViolations({ root: driftRoot, forbidden: FROZEN_FORBIDDEN });
			expect(legacyOnly).toHaveLength(1);

			// Opt-in via styleRegressionViolations appends both consolidation checks.
			const combined = styleRegressionViolations({
				root: driftRoot,
				forbidden: FROZEN_FORBIDDEN,
				consolidation: {
					sheetRoots: [join(driftRoot, 'lib/ui/sheet')],
					dialogAllowlist: new Set([join(driftRoot, 'AllowedDialog.svelte')]),
				},
			});
			expect(combined).toHaveLength(3);
			expect(combined[1]?.reason).toBe(LEGACY_CHEVRON_PATH_PATTERN.reason);
			expect(combined[1]?.hits).toEqual(['src/LegacyChevron.svelte']);
			expect(combined[2]?.reason).toBe(ADHOC_DIALOG_ROLE_PATTERN.reason);
			expect(combined[2]?.hits).toEqual(['src/AdhocDialog.svelte', 'src/SingleQuotedDialog.svelte']);

			// Standalone helper honors src/-prefixed allowlist entries and ignoreTestFixtures: false.
			const direct = uiConsolidationViolations({
				root: driftRoot,
				ignoreTestFixtures: false,
				allowlist: new Set(['src/LegacyChevron.svelte']),
				dialogAllowlist: new Set(['src/AllowedDialog.svelte', 'src/SingleQuotedDialog.svelte']),
				sheetRoots: [join(driftRoot, 'lib/ui/sheet')],
			});
			expect(direct).toHaveLength(2);
			expect(direct[0]?.hits).toEqual(['src/lib/test-fixtures/DialogFixture.svelte']);
			expect(direct[1]?.hits).toEqual([
				'src/AdhocDialog.svelte',
				'src/Modal.test.svelte',
				'src/lib/__tests__/Harness.svelte',
				'src/lib/test-fixtures/DialogFixture.svelte',
			]);
		} finally {
			rmSync(driftRoot, { recursive: true, force: true });
		}
	});
});

describe('brandHex engine', () => {
	it('rejects empty or malformed consumer policy', () => {
		expect(() => buildBrandHexPattern([])).toThrow(/at least one/i);
		expect(() => buildBrandHexPattern(['orange'])).toThrow(/6-digit hex/i);
	});

	it('compiles the configured hex pattern', () => {
		expect(buildBrandHexPattern(FROZEN_BRAND_HEXES).source).toBe('#(?:123abc|fedcba)\\b');
	});

	it('catches raw hex, skips comments, honors the allowlist, counts files', () => {
		const res = brandHexViolations({
			root,
			hexes: FROZEN_BRAND_HEXES,
			allowlist: new Set([join(root, 'lib/styles/tokens.css')]),
		});
		expect(res.fileCount).toBeGreaterThan(0);
		expect(res.violations).toHaveLength(1);
		expect(res.violations[0]).toContain('RawHex.svelte:1');
	});
});

describe('datavizDoctrine engine', () => {
	it('catches an affordance fill on stripped source', () => {
		const bad = datavizViolations('<rect fill="var(--primary)" />');
		expect(bad).toHaveLength(1);
	});

	it('honors the allow-marker window on ORIGINAL source', () => {
		const src = '<!-- dataviz-allow: interactive -->\n<rect fill="var(--primary)" />';
		expect(datavizViolations(src)).toEqual([]);
	});

	it('never trips on doctrine prose inside comments', () => {
		expect(datavizViolations('<!-- never use fill="var(--primary)" for data -->')).toEqual([]);
	});

	it('catches utility-class fills', () => {
		expect(datavizViolations('<div class="bg-success"></div>')).toHaveLength(1);
		expect(datavizViolations('<div class="bg-dataviz-status-on-time"></div>')).toEqual([]);
	});
});

describe('tvOnlyInUi engine', () => {
	it('flags value imports outside uiRoots, allows ui/ and type-only imports', () => {
		const res = tvOnlyInUiViolations({
			root,
			uiRoots: [join(root, 'lib/components/ui')],
		});
		expect(res.fileCount).toBeGreaterThan(0);
		expect(res.violations).toHaveLength(1);
		expect(res.violations[0]).toContain('Feature.svelte');
	});
});

describe('pre-scanned snapshot execution', () => {
	it('matches filesystem walk results across styleRegressions, brandHex and tvOnlyInUi', () => {
		const allowlist = new Set([join(root, 'lib/styles/tokens.css')]);
		const uiRoots = [join(root, 'lib/components/ui')];
		const snapshot = collectTextFiles(root, {
			extensions: ['.svelte', '.ts', '.css', '.probe'],
		});

		expect(
			styleRegressionViolations({
				root,
				forbidden: FROZEN_FORBIDDEN,
				consolidation: true,
				snapshot,
			}),
		).toEqual(
			styleRegressionViolations({
				root,
				forbidden: FROZEN_FORBIDDEN,
				consolidation: true,
			}),
		);

		expect(
			uiConsolidationViolations({
				root,
				snapshot,
			}),
		).toEqual(
			uiConsolidationViolations({
				root,
			}),
		);

		expect(
			brandHexViolations({
				root,
				hexes: FROZEN_BRAND_HEXES,
				allowlist,
				snapshot,
			}),
		).toEqual(
			brandHexViolations({
				root,
				hexes: FROZEN_BRAND_HEXES,
				allowlist,
			}),
		);

		expect(
			tvOnlyInUiViolations({
				root,
				uiRoots,
				snapshot,
			}),
		).toEqual(
			tvOnlyInUiViolations({
				root,
				uiRoots,
			}),
		);
	});

	it('reads file contents from the supplied snapshot without walking disk', () => {
		const virtualRoot = join(root, 'does-not-exist-on-disk');
		const snapshot = new Map<string, string>([
			[join(virtualRoot, 'Card.svelte'), '<div class="bg-legacy" style="color: #123ABC"></div>\n'],
			[join(virtualRoot, 'Page.svelte'), "<script>import { tv } from 'tailwind-variants';</script>\n"],
			[join(virtualRoot, 'Ignored.test.ts'), "import { tv } from 'tailwind-variants'; const c = '#123ABC';\n"],
			[join(root, 'Outside.svelte'), '<div class="bg-legacy"></div>\n'],
		]);

		const style = styleRegressionViolations({
			root: virtualRoot,
			forbidden: FROZEN_FORBIDDEN,
			snapshot,
		});
		expect(style[0]?.hits).toEqual(['src/Card.svelte']);

		const hex = brandHexViolations({
			root: virtualRoot,
			hexes: FROZEN_BRAND_HEXES,
			snapshot,
		});
		expect(hex.fileCount).toBe(2);
		expect(hex.violations).toEqual(['Card.svelte:1: <div class="bg-legacy" style="color: #123ABC"></div>']);

		const tv = tvOnlyInUiViolations({
			root: virtualRoot,
			uiRoots: [join(virtualRoot, 'ui')],
			snapshot,
		});
		expect(tv.fileCount).toBe(2);
		expect(tv.violations).toEqual(["Page.svelte: import { tv } from 'tailwind-variants'"]);
	});
});

describe('contrast math', () => {
	it('WCAG math sanity: black on white is 21:1', () => {
		expect(ratio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
	});
});

describe('blankComments contract', () => {
	it('preserves newlines and line alignment', () => {
		const src = 'a\n/* two\nline comment */\nb // tail\nc';
		const out = blankComments(src);
		expect(out.split('\n')).toHaveLength(src.split('\n').length);
		expect(out).toContain('a\n');
		expect(out).not.toContain('comment');
		expect(out).not.toContain('tail');
	});
});
