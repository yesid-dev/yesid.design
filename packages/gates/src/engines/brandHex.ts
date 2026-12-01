// Raw brand-hex gate engine: catches literal brand hex values in comment-stripped
// source so theme colors always flow through design tokens. Consumers supply their
// own hex policy.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
	entriesFromSnapshot,
	relativePathFromRoot,
	walkFiltered,
	type FileSnapshot,
} from './walk.js';
import { blankComments, numbered } from './comments.js';

export interface BrandHexConfig {
	/** Absolute scan root (the app's src/). */
	root: string;
	/** Consumer-owned brand hexes to ban. */
	hexes: readonly string[];
	/** Absolute paths where the hex is legitimately defined (e.g. generated token CSS). */
	allowlist?: ReadonlySet<string>;
	/** Extensions scanned. Defaults to `['.svelte', '.ts', '.css']`, excluding tests. */
	extensions?: readonly string[];
	/** Optional pre-scanned text snapshot to reuse across engines instead of walking `root`. */
	snapshot?: FileSnapshot;
}

export function buildBrandHexPattern(hexes: readonly string[]): RegExp {
	if (hexes.length === 0) throw new Error('brandHex: expected at least one brand hex');
	const body = hexes
		.map((hex) => {
			if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
				throw new Error(`brandHex: expected a 6-digit hex color, got "${hex}"`);
			}
			return hex.slice(1).toLowerCase();
		})
		.join('|');
	return new RegExp(`#(?:${body})\\b`, 'i');
}

export interface BrandHexResult {
	/** Files scanned (consumers assert > 0 to guard against a wrong path). */
	fileCount: number;
	/** '<relPath>:<line>: <trimmed line>' entries. */
	violations: string[];
}

export function brandHexViolations(config: BrandHexConfig): BrandHexResult {
	const extensions = config.extensions ?? ['.svelte', '.ts', '.css'];
	const allowlist = config.allowlist ?? new Set<string>();
	const pattern = buildBrandHexPattern(config.hexes);
	const rootAbs = resolve(config.root);
	const exclude = (p: string) => /\.(test|spec)\.ts$/.test(p) || allowlist.has(p);
	const fileEntries: Array<[string, string | null]> = config.snapshot
		? entriesFromSnapshot(rootAbs, config.snapshot, { extensions, exclude })
		: walkFiltered(rootAbs, { extensions, exclude }).map((file) => [file, null]);
	const violations: string[] = [];
	for (const [file, cachedSource] of fileEntries) {
		const scanned = blankComments(cachedSource ?? readFileSync(file, 'utf-8'));
		for (const [n, line] of numbered(scanned)) {
			if (pattern.test(line)) {
				violations.push(`${relativePathFromRoot(rootAbs, file)}:${n}: ${line.trim()}`);
			}
		}
	}
	return { fileCount: fileEntries.length, violations };
}
