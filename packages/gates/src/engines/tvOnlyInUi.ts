// tv()-only-in-ui gate engine: value imports from 'tailwind-variants' are permitted
// only inside configured uiRoots. Type-only imports (`import type { ... }`) are
// allowed anywhere.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
	entriesFromSnapshot,
	isPathWithin,
	relativePathFromRoot,
	walkFiltered,
	type FileSnapshot,
} from './walk.js';
import { blankComments } from './comments.js';

export interface TvOnlyInUiConfig {
	/** Absolute scan root (the app's src/). */
	root: string;
	/** Roots (absolute) under which tailwind-variants value imports are legal. */
	uiRoots: readonly string[];
	extensions?: readonly string[];
	/** Optional pre-scanned text snapshot to reuse across engines instead of walking `root`. */
	snapshot?: FileSnapshot;
}

// Matches any import statement from 'tailwind-variants' that is NOT type-only.
// Multi-line friendly: [\s\S]*? spans line breaks inside the specifier list.
const TV_VALUE_IMPORT = /import\s+(?!type\b)[\s\S]*?from\s*['"]tailwind-variants['"]/g;

export interface TvGateResult {
	fileCount: number;
	/** '<relPath>: <matched import (collapsed)>' entries. */
	violations: string[];
}

export function tvOnlyInUiViolations(config: TvOnlyInUiConfig): TvGateResult {
	const extensions = config.extensions ?? ['.svelte', '.ts'];
	const rootAbs = resolve(config.root);
	const uiRoots = config.uiRoots.map((r) => resolve(r));
	const exclude = (p: string) =>
		/\.(test|spec)\.ts$/.test(p) || uiRoots.some((ui) => isPathWithin(ui, p));
	const fileEntries: Array<[string, string | null]> = config.snapshot
		? entriesFromSnapshot(rootAbs, config.snapshot, { extensions, exclude })
		: walkFiltered(rootAbs, { extensions, exclude }).map((file) => [file, null]);
	const violations: string[] = [];
	for (const [file, cachedSource] of fileEntries) {
		const scanned = blankComments(cachedSource ?? readFileSync(file, 'utf-8'));
		const matches = scanned.match(TV_VALUE_IMPORT);
		if (!matches) continue;
		for (const m of matches) {
			violations.push(
				`${relativePathFromRoot(rootAbs, file)}: ${m.replace(/\s+/g, ' ').trim()}`,
			);
		}
	}
	return { fileCount: fileEntries.length, violations };
}
