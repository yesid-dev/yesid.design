// Style regression gate engine: scans matching source files against caller-defined
// forbidden patterns, reporting hits relative to the scan root. Each file is read once,
// and caller-owned RegExp state is restored after every match.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { blankComments } from './comments.js';
import {
	entriesFromSnapshot,
	isPathWithin,
	relativePathFromRoot,
	walk,
	type FileSnapshot,
} from './walk.js';

export interface ForbiddenPattern {
	pattern: RegExp;
	reason: string;
}

export interface ConsolidationCheckConfig {
	/** Skip files matching test or fixture path conventions under `root`. Defaults to `true`. */
	ignoreTestFixtures?: boolean;
	/** Files (absolute paths, root-relative POSIX paths, or `src/...` paths) exempt from all consolidation checks. */
	allowlist?: ReadonlySet<string>;
	/** Files (absolute paths, root-relative POSIX paths, or `src/...` paths) allowed to render `role="dialog"` directly. */
	dialogAllowlist?: ReadonlySet<string>;
	/** Absolute directory roots owning `@yesid/ui/sheet` primitives where `role="dialog"` is permitted. */
	sheetRoots?: readonly string[];
}

export interface StyleRegressionConfig {
	/** Absolute scan root (the app's src/). */
	root: string;
	/** File extensions to scan. Defaults to `['.svelte']`. */
	extensions?: readonly string[];
	/** Optional pre-scanned text snapshot to reuse across engines instead of walking `root`. */
	snapshot?: FileSnapshot;
	forbidden: readonly ForbiddenPattern[];
	/**
	 * Opt-in UI consolidation drift checks catching the legacy solid-triangle chevron SVG path
	 * and ad-hoc `role="dialog"` outside `@yesid/ui/sheet`. Disabled when omitted so existing
	 * `forbidden`-only callers keep exact result counts.
	 */
	consolidation?: boolean | ConsolidationCheckConfig;
}

export interface UiConsolidationConfig extends ConsolidationCheckConfig {
	/** Absolute scan root (the app's src/). */
	root: string;
	/** File extensions to scan. Defaults to `['.svelte']`. */
	extensions?: readonly string[];
	/** Optional pre-scanned text snapshot to reuse across engines instead of walking `root`. */
	snapshot?: FileSnapshot;
}

export interface ForbiddenHit {
	pattern: RegExp;
	reason: string;
	/** File paths under the scan root, prefixed `src/` with `/` separators on every OS. */
	hits: string[];
}

export const LEGACY_CHEVRON_PATH_PATTERN: ForbiddenPattern = {
	pattern: /\bM8\s+4l7\s+6-7\s+6V4z\b/,
	reason: 'legacy solid-triangle chevron SVG path is forbidden; use ChevronToggle from @yesid/ui/brand',
};

export const ADHOC_DIALOG_ROLE_PATTERN: ForbiddenPattern = {
	pattern: /\brole\s*=\s*["']dialog["']/,
	reason: 'ad-hoc role="dialog" is forbidden outside @yesid/ui/sheet',
};

export const UI_CONSOLIDATION_FORBIDDEN: readonly ForbiddenPattern[] = [
	LEGACY_CHEVRON_PATH_PATTERN,
	ADHOC_DIALOG_ROLE_PATTERN,
];

const TEST_FIXTURE_PATH = /(?:^|\/)(?:__tests__|test-fixtures|fixtures)\//i;
const TEST_FILE_SUFFIX = /\.(?:test|spec)\.[a-z0-9]+$/i;

function isTestFixturePath(relFromRoot: string): boolean {
	return TEST_FIXTURE_PATH.test(relFromRoot) || TEST_FILE_SUFFIX.test(relFromRoot);
}

function normalizePathSet(entries: ReadonlySet<string> | undefined): {
	raw: Set<string>;
	resolved: Set<string>;
} {
	const raw = new Set<string>();
	const resolved = new Set<string>();
	if (!entries) return { raw, resolved };
	for (const entry of entries) {
		raw.add(entry.replaceAll('\\', '/'));
		resolved.add(resolve(entry));
	}
	return { raw, resolved };
}

function isInAllowlist(
	list: { raw: Set<string>; resolved: Set<string> },
	absFile: string,
	relFromRoot: string,
	prefixedPath: string,
): boolean {
	return (
		list.resolved.has(absFile) ||
		list.raw.has(relFromRoot) ||
		list.raw.has(prefixedPath)
	);
}

function matches(pattern: RegExp, source: string): boolean {
	const callerLastIndex = pattern.lastIndex;
	pattern.lastIndex = 0;
	try {
		return pattern.test(source);
	} finally {
		pattern.lastIndex = callerLastIndex;
	}
}

/** Run the FORBIDDEN table over the tree; one entry per pattern (empty hits = pass). */
export function styleRegressionViolations(config: StyleRegressionConfig): ForbiddenHit[] {
	const extensions = config.extensions ?? ['.svelte'];
	const rootAbs = resolve(config.root);
	const fileEntries: Array<[string, string | null]> = config.snapshot
		? entriesFromSnapshot(rootAbs, config.snapshot, { extensions })
		: walk(rootAbs, extensions).map((file) => [file, null]);
	const results = config.forbidden.map(({ pattern, reason }) => ({
		pattern,
		reason,
		hits: [] as string[],
	}));

	const consolidationConfig =
		config.consolidation === true
			? {}
			: config.consolidation && typeof config.consolidation === 'object'
				? config.consolidation
				: null;

	const ignoreTestFixtures = consolidationConfig?.ignoreTestFixtures ?? true;
	const globalAllowlist = normalizePathSet(consolidationConfig?.allowlist);
	const dialogAllowlist = normalizePathSet(consolidationConfig?.dialogAllowlist);
	const sheetRoots = (consolidationConfig?.sheetRoots ?? []).map((dir) => resolve(dir));

	const chevronHit: ForbiddenHit | null = consolidationConfig
		? {
				pattern: LEGACY_CHEVRON_PATH_PATTERN.pattern,
				reason: LEGACY_CHEVRON_PATH_PATTERN.reason,
				hits: [],
			}
		: null;
	const dialogHit: ForbiddenHit | null = consolidationConfig
		? {
				pattern: ADHOC_DIALOG_ROLE_PATTERN.pattern,
				reason: ADHOC_DIALOG_ROLE_PATTERN.reason,
				hits: [],
			}
		: null;

	for (const [file, cachedSource] of fileEntries) {
		const source = cachedSource ?? readFileSync(file, 'utf-8');
		const absFile = resolve(file);
		const relFromRoot = relativePathFromRoot(rootAbs, absFile);
		const relativePath = `src/${relFromRoot}`;

		for (const result of results) {
			if (matches(result.pattern, source)) result.hits.push(relativePath);
		}

		if (consolidationConfig && chevronHit && dialogHit) {
			if (ignoreTestFixtures && isTestFixturePath(relFromRoot)) continue;
			if (isInAllowlist(globalAllowlist, absFile, relFromRoot, relativePath)) continue;

			const stripped = blankComments(source);
			if (matches(chevronHit.pattern, stripped)) {
				chevronHit.hits.push(relativePath);
			}

			const dialogAllowed =
				isInAllowlist(dialogAllowlist, absFile, relFromRoot, relativePath) ||
				sheetRoots.some((sheetRoot) => isPathWithin(sheetRoot, absFile));
			if (!dialogAllowed && matches(dialogHit.pattern, stripped)) {
				dialogHit.hits.push(relativePath);
			}
		}
	}

	if (chevronHit && dialogHit) {
		results.push(chevronHit, dialogHit);
	}

	return results;
}

/** Run the UI consolidation drift checks (legacy triangle chevron path and ad-hoc `role="dialog"`). */
export function uiConsolidationViolations(config: UiConsolidationConfig): ForbiddenHit[] {
	return styleRegressionViolations({
		root: config.root,
		extensions: config.extensions,
		snapshot: config.snapshot,
		forbidden: [],
		consolidation: {
			ignoreTestFixtures: config.ignoreTestFixtures,
			allowlist: config.allowlist,
			dialogAllowlist: config.dialogAllowlist,
			sheetRoots: config.sheetRoots,
		},
	});
}
