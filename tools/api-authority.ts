/// <reference path="./svelte2tsx-mjs.d.ts" />

import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Extractor, ExtractorConfig, ExtractorLogLevel } from '@microsoft/api-extractor';
import { emitDts } from 'svelte2tsx/index.mjs';
import ts from 'typescript';
import {
	API_PACKAGES,
	API_REPORT_PATHS,
	readChangeFragmentInputs,
	parseChangeFragment,
	parseChangeFragments,
	type ParsedChangeFragment,
	type ReleaseBump,
	type ApiPackageName,
	type ApiPackage,
} from './release-core.js';

export {
	API_PACKAGES,
	API_REPORT_PATHS,
	readChangeFragmentInputs,
	parseChangeFragment,
	type ParsedChangeFragment,
	type ReleaseBump,
	type ApiPackageName,
	type ApiPackage,
};

export interface ApiApprovalInput {
	baseReports: Readonly<Partial<Record<ApiPackageName, string>>>;
	currentReports: Readonly<Partial<Record<ApiPackageName, string>>>;
	baseFragments: Readonly<Record<string, string>>;
	currentFragments: Readonly<Record<string, string>>;
}

export interface ApiApprovalResult {
	changedPackages: ApiPackageName[];
	newFragments: string[];
}

export interface PublicSymbol {
	packageName: ApiPackageName;
	subpath: string;
	name: string;
	releaseTag: string | undefined;
}

export type ConditionalExport = Readonly<Record<string, string>>;
export type PackageExport = string | ConditionalExport;

export interface DeclarationNamespace {
	name: string;
	target: string;
}

export interface DirectAssetTarget {
	subpath: string;
	target: string;
	conditions: string[];
}

interface PackageManifest {
	name: string;
	exports?: Readonly<Record<string, PackageExport>>;
}

const DIRECT_ASSET = /\.(?:css|json)$/u;

function readJson<T>(path: string): T {
	return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function normalizeLineEndings(source: string): string {
	return source.replaceAll('\r\n', '\n').replaceAll('\r', '\n');
}

function sha256(path: string): string {
	return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function exportTargets(value: PackageExport): string[] {
	return typeof value === 'string' ? [value] : Object.values(value);
}

function uniqueSourceTargets(exports: Readonly<Record<string, PackageExport>>): string[] {
	const targets: string[] = [];
	for (const value of Object.values(exports)) {
		for (const target of exportTargets(value)) {
			if (!DIRECT_ASSET.test(target) && !targets.includes(target)) targets.push(target);
		}
	}
	return targets;
}

function declarationPath(packageOutput: string, target: string): string {
	return join(packageOutput, target.replace(/^\.\//u, '').replace(/\.ts$/u, '.d.ts'));
}

function surfaceName(target: string): string {
	const parts = target
		.replace(/^\.\/src\//u, '')
		.replace(/(?:\/index)?\.ts$/u, '')
		.split(/[^A-Za-z0-9]+/u)
		.filter(Boolean);
	const name = parts.map((part) => `${part[0]?.toUpperCase()}${part.slice(1)}`).join('');
	if (!name) return 'Root';
	return /^\d/u.test(name) ? `Surface${name}` : name;
}

export function planDeclarationNamespaces(targets: readonly string[]): DeclarationNamespace[] {
	const planned = targets.map((target) => ({ name: surfaceName(target), target }));
	const byName = new Map<string, string[]>();
	for (const { name, target } of planned) {
		const collisions = byName.get(name) ?? [];
		collisions.push(target);
		byName.set(name, collisions);
	}
	for (const [name, collisions] of byName) {
		if (collisions.length > 1) {
			throw new Error(`Declaration namespace collision ${name}: ${collisions.join(', ')}`);
		}
	}
	return planned;
}

export function collectDirectAssetTargets(
	exports: Readonly<Record<string, PackageExport>>,
): DirectAssetTarget[] {
	const assets: DirectAssetTarget[] = [];
	for (const [subpath, value] of Object.entries(exports)) {
		const conditions = typeof value === 'string' ? [['default', value] as const] : Object.entries(value);
		for (const [condition, target] of conditions) {
			if (!DIRECT_ASSET.test(target)) continue;
			const existing = assets.find(
				(candidate) => candidate.subpath === subpath && candidate.target === target,
			);
			if (existing) existing.conditions.push(condition);
			else assets.push({ subpath, target, conditions: [condition] });
		}
	}
	return assets;
}

function formatDiagnostics(diagnostics: readonly ts.Diagnostic[]): string {
	return diagnostics
		.map((diagnostic) => {
			const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
			if (!diagnostic.file || diagnostic.start === undefined) return message;
			const position = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
			return `${diagnostic.file.fileName}:${position.line + 1}:${position.character + 1} ${message}`;
		})
		.join('\n');
}

function readCompilerOptions(sourcePackage: string): ts.CompilerOptions {
	const configPath = join(sourcePackage, 'tsconfig.json');
	const config = ts.readConfigFile(configPath, ts.sys.readFile);
	if (config.error) throw new Error(formatDiagnostics([config.error]));
	const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, sourcePackage);
	if (parsed.errors.length > 0) throw new Error(formatDiagnostics(parsed.errors));
	return parsed.options;
}

function emitTypeScriptDeclarations(
	sourcePackage: string,
	packageOutput: string,
	targets: readonly string[],
	compilerOptions: ts.CompilerOptions,
): void {
	const rootNames = targets.map((target) => resolve(sourcePackage, target));
	const program = ts.createProgram(rootNames, {
		...compilerOptions,
		declaration: true,
		declarationMap: false,
		declarationDir: packageOutput,
		emitDeclarationOnly: true,
		noEmit: false,
		rootDir: sourcePackage,
	});
	const emit = program.emit();
	const diagnostics = [...ts.getPreEmitDiagnostics(program), ...emit.diagnostics].filter(
		(diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
	);
	if (diagnostics.length > 0) throw new Error(formatDiagnostics(diagnostics));
}

async function emitPackageDeclarations(
	repositoryRoot: string,
	config: ApiPackage,
	packageOutput: string,
	targets: readonly string[],
): Promise<void> {
	const sourcePackage = join(repositoryRoot, 'packages', config.directory);
	const compilerOptions = readCompilerOptions(sourcePackage);
	if (config.name === '@yesid/ui') {
		await emitDts({
			declarationDir: packageOutput,
			libRoot: sourcePackage,
			svelteShimsPath: join(
				repositoryRoot,
				'node_modules',
				'svelte2tsx',
				'svelte-shims-v4.d.ts',
			),
			// Only the published sources (package.json files): tests and fixtures are not API.
			tsconfig: 'tsconfig.api.json',
		});
		return;
	}
	emitTypeScriptDeclarations(sourcePackage, packageOutput, targets, compilerOptions);
}

function hasInternalJsDoc(node: ts.Node): boolean {
	return ts.getJSDocTags(node).some((tag) => tag.tagName.text.toLowerCase() === 'internal');
}

function resolveRelativeDeclaration(fromFile: string, specifier: string): string | undefined {
	if (!specifier.startsWith('.')) return undefined;
	const base = resolve(dirname(fromFile), specifier);
	const stripped = base.replace(/\.(?:[cm]?js|ts)$/u, '');
	const candidates = [
		`${stripped}.d.ts`,
		join(base, 'index.d.ts'),
		base.endsWith('.d.ts') ? base : undefined,
	];
	for (const candidate of candidates) {
		if (candidate && existsSync(candidate)) return candidate;
	}
	return undefined;
}

function collectInternalDtsExports(
	entrypoint: string,
	visited = new Set<string>(),
): Set<string> {
	const resolved = resolve(entrypoint);
	if (visited.has(resolved) || !existsSync(resolved)) return new Set();
	visited.add(resolved);
	const source = readFileSync(resolved, 'utf8');
	const file = ts.createSourceFile(resolved, source, ts.ScriptTarget.Latest, true);
	const internal = new Set<string>();
	for (const statement of file.statements) {
		if (ts.isExportDeclaration(statement)) {
			if (statement.exportClause && ts.isNamedExports(statement.exportClause)) {
				const statementInternal = hasInternalJsDoc(statement);
				for (const specifier of statement.exportClause.elements) {
					if (statementInternal || hasInternalJsDoc(specifier)) {
						internal.add(specifier.name.text);
					}
				}
			} else if (
				!statement.exportClause &&
				statement.moduleSpecifier &&
				ts.isStringLiteral(statement.moduleSpecifier)
			) {
				const target = resolveRelativeDeclaration(resolved, statement.moduleSpecifier.text);
				if (target) {
					for (const name of collectInternalDtsExports(target, visited)) internal.add(name);
				}
			}
			continue;
		}
		if (!hasInternalJsDoc(statement)) continue;
		const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) : undefined;
		const isExported = modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
		if (!isExported) continue;
		if (ts.isVariableStatement(statement)) {
			for (const declaration of statement.declarationList.declarations) {
				if (ts.isIdentifier(declaration.name)) internal.add(declaration.name.text);
			}
		} else if (
			(ts.isFunctionDeclaration(statement) ||
				ts.isClassDeclaration(statement) ||
				ts.isInterfaceDeclaration(statement) ||
				ts.isTypeAliasDeclaration(statement) ||
				ts.isEnumDeclaration(statement) ||
				ts.isModuleDeclaration(statement)) &&
			statement.name &&
			ts.isIdentifier(statement.name)
		) {
			internal.add(statement.name.text);
		}
	}
	return internal;
}

function extractReportSymbols(
	report: string,
	packageName: ApiPackageName,
	namespaces: readonly (DeclarationNamespace & { entrypoint: string })[],
	exports: Readonly<Record<string, PackageExport>>,
): PublicSymbol[] {
	const fenceStart = report.indexOf('```ts\n');
	const fenceEnd = fenceStart === -1 ? -1 : report.lastIndexOf('\n```');
	if (fenceStart === -1 || fenceEnd <= fenceStart) {
		throw new Error(`Cannot inspect API Extractor report for ${packageName}`);
	}
	const tsSource = report.slice(fenceStart + '```ts\n'.length, fenceEnd);
	const file = ts.createSourceFile('surface.api.md.ts', tsSource, ts.ScriptTarget.Latest, true);
	const namespaceNames = new Set(namespaces.map(({ name }) => name));
	const internalDeclarations = new Set<string>();
	const namespaceExports = new Map<string, Array<{ localName: string; exportedName: string }>>();

	for (const statement of file.statements) {
		if (
			ts.isModuleDeclaration(statement) &&
			ts.isIdentifier(statement.name) &&
			namespaceNames.has(statement.name.text) &&
			statement.body &&
			ts.isModuleBlock(statement.body)
		) {
			const members: Array<{ localName: string; exportedName: string }> = [];
			for (const inner of statement.body.statements) {
				if (
					ts.isExportDeclaration(inner) &&
					inner.exportClause &&
					ts.isNamedExports(inner.exportClause)
				) {
					for (const specifier of inner.exportClause.elements) {
						members.push({
							localName: specifier.propertyName?.text ?? specifier.name.text,
							exportedName: specifier.name.text,
						});
					}
				}
			}
			namespaceExports.set(statement.name.text, members);
			continue;
		}
		const comments = ts.getLeadingCommentRanges(tsSource, statement.pos) ?? [];
		const isInternal = comments.some((range) =>
			/^\s*\/\/\s*@internal\b/u.test(tsSource.slice(range.pos, range.end)),
		);
		if (!isInternal) continue;
		if (ts.isVariableStatement(statement)) {
			for (const declaration of statement.declarationList.declarations) {
				if (ts.isIdentifier(declaration.name)) internalDeclarations.add(declaration.name.text);
			}
		} else if (
			(ts.isFunctionDeclaration(statement) ||
				ts.isClassDeclaration(statement) ||
				ts.isInterfaceDeclaration(statement) ||
				ts.isTypeAliasDeclaration(statement) ||
				ts.isEnumDeclaration(statement) ||
				ts.isModuleDeclaration(statement)) &&
			statement.name &&
			ts.isIdentifier(statement.name)
		) {
			internalDeclarations.add(statement.name.text);
		}
	}

	const symbols: PublicSymbol[] = [];
	for (const { name: namespace, target, entrypoint } of namespaces) {
		const members = namespaceExports.get(namespace) ?? [];
		const internalInDts = collectInternalDtsExports(entrypoint);
		for (const subpath of publicSubpathsForTarget(exports, target)) {
			for (const { localName, exportedName } of members) {
				symbols.push({
					packageName,
					subpath,
					name: exportedName,
					releaseTag:
						internalDeclarations.has(localName) || internalInDts.has(exportedName)
							? 'internal'
							: undefined,
				});
			}
		}
	}
	return symbols;
}

function extractorReport(
	repositoryRoot: string,
	packageOutput: string,
	entrypoint: string,
	reportName: string,
): string {
	const reportRoot = join(packageOutput, '.api-extractor', reportName);
	const approved = join(reportRoot, 'approved');
	const generated = join(reportRoot, 'generated');
	mkdirSync(approved, { recursive: true });
	mkdirSync(generated, { recursive: true });
	const packageJsonPath = join(packageOutput, 'package.json');
	const configPath = join(packageOutput, 'api-extractor.json');
	const extractorConfig = ExtractorConfig.prepare({
		configObject: {
			projectFolder: packageOutput,
			mainEntryPointFilePath: entrypoint,
			compiler: { tsconfigFilePath: join(packageOutput, 'tsconfig.json'), skipLibCheck: true },
			apiReport: {
				enabled: true,
				includeForgottenExports: true,
				reportFileName: 'surface',
				reportFolder: approved,
				reportTempFolder: generated,
				reportVariants: ['complete'],
			},
			docModel: { enabled: false },
			dtsRollup: { enabled: false },
			tsdocMetadata: { enabled: false },
			newlineKind: 'lf',
		},
		configObjectFullPath: configPath,
		packageJsonFullPath: packageJsonPath,
	});
	const errors: string[] = [];
	const result = Extractor.invoke(extractorConfig, {
		localBuild: true,
		showVerboseMessages: false,
		typescriptCompilerFolder: join(repositoryRoot, 'node_modules', 'typescript'),
		messageCallback(message) {
			if (message.logLevel === ExtractorLogLevel.Error) errors.push(message.text);
			message.handled = true;
		},
	});
	if (!result.succeeded) {
		throw new Error(`API Extractor failed for ${entrypoint}\n${errors.join('\n')}`);
	}
	return normalizeLineEndings(readFileSync(join(approved, 'surface.api.md'), 'utf8')).trim();
}

function formatExportMap(exports: Readonly<Record<string, PackageExport>>): string {
	const lines = ['## Conditioned exports', ''];
	for (const [subpath, value] of Object.entries(exports)) {
		lines.push(`### \`${subpath}\``);
		if (typeof value === 'string') {
			lines.push('', `- \`default\` → \`${value}\``, '');
			continue;
		}
		lines.push('');
		for (const [condition, target] of Object.entries(value)) {
			lines.push(`- \`${condition}\` → \`${target}\``);
		}
		lines.push('');
	}
	return lines.join('\n');
}

function publicSubpathsForTarget(
	exports: Readonly<Record<string, PackageExport>>,
	target: string,
): string[] {
	return Object.entries(exports)
		.filter(([, value]) => exportTargets(value).includes(target))
		.map(([subpath]) => subpath);
}

async function createPackageReport(
	repositoryRoot: string,
	workspaceRoot: string,
	config: ApiPackage,
): Promise<string> {
	const sourcePackage = join(repositoryRoot, 'packages', config.directory);
	const manifest = readJson<PackageManifest>(join(sourcePackage, 'package.json'));
	if (manifest.name !== config.name || !manifest.exports) {
		throw new Error(`${sourcePackage}/package.json does not define ${config.name} exports`);
	}
	const exports = manifest.exports;
	const packageOutput = join(workspaceRoot, 'packages', config.directory);
	mkdirSync(packageOutput, { recursive: true });
	cpSync(join(sourcePackage, 'package.json'), join(packageOutput, 'package.json'));
	writeFileSync(
		join(packageOutput, 'tsconfig.json'),
		`${JSON.stringify(
			{
				compilerOptions: {
					lib: ['ES2022', 'DOM', 'DOM.Iterable'],
					module: 'ESNext',
					moduleResolution: 'bundler',
					resolveJsonModule: true,
					skipLibCheck: true,
					strict: true,
					target: 'ES2022',
				},
				include: ['**/*.d.ts'],
			},
			null,
			2,
		)}\n`,
	);

	const targets = uniqueSourceTargets(exports);
	await emitPackageDeclarations(repositoryRoot, config, packageOutput, targets);

	const declarationSections: string[] = ['## Declaration namespaces', ''];
	const syntheticExports: string[] = [];
	const namespaces = planDeclarationNamespaces(targets).map((namespace) => {
		const entrypoint = declarationPath(packageOutput, namespace.target);
		if (!existsSync(entrypoint)) {
			throw new Error(`${config.name} export target ${namespace.target} did not emit ${entrypoint}`);
		}
		return { ...namespace, entrypoint };
	});
	for (const { name: namespace, target } of namespaces) {
		const subpaths = publicSubpathsForTarget(exports, target);
		const declarationRelative = `./${target
			.replace(/^\.\//u, '')
			.replace(/\.ts$/u, '.js')}`;
		syntheticExports.push(`export * as ${namespace} from ${JSON.stringify(declarationRelative)};`);
		declarationSections.push(
			`- \`${namespace}\` → \`${target}\` (${subpaths.map((subpath) => `\`${subpath}\``).join(', ')})`,
		);
	}
	declarationSections.push('');
	const syntheticEntrypoint = join(packageOutput, 'api-surface.d.ts');
	writeFileSync(syntheticEntrypoint, `${syntheticExports.join('\n')}\n`);
	const extracted = extractorReport(repositoryRoot, packageOutput, syntheticEntrypoint, 'package');
	validatePublicSymbols(extractReportSymbols(extracted, config.name, namespaces, exports));
	declarationSections.push(extracted, '');

	const assetSection = ['## Direct public assets', ''];
	for (const { subpath, target, conditions } of collectDirectAssetTargets(exports)) {
		assetSection.push(
			`- \`${subpath}\` - direct asset \`${target}\` (${conditions.map((condition) => `\`${condition}\``).join(', ')}), sha256 \`${sha256(resolve(sourcePackage, target))}\``,
		);
	}
	assetSection.push('');

	return normalizeLineEndings(
		[
			'<!-- GENERATED: bun run api:report; DO NOT EDIT -->',
			`# \`${config.name}\` API surface`,
			'',
			formatExportMap(exports),
			assetSection.join('\n'),
			declarationSections.join('\n'),
		]
			.join('\n')
			.trimEnd() + '\n',
	);
}

function createApiWorkspace(repositoryRoot: string): string {
	const nodeModules = join(repositoryRoot, 'node_modules');
	if (!existsSync(nodeModules)) throw new Error('node_modules is required; run bun install first');
	const workspaceRoot = mkdtempSync(join(tmpdir(), 'yesid-api-authority-'));
	symlinkSync(nodeModules, join(workspaceRoot, 'node_modules'), 'junction');
	return workspaceRoot;
}

export async function createApiReport(
	repositoryRootInput: string,
	packageName: ApiPackageName,
): Promise<string> {
	const repositoryRoot = resolve(repositoryRootInput);
	const config = API_PACKAGES.find((candidate) => candidate.name === packageName);
	if (!config) throw new Error(`Unknown released package ${packageName}`);
	const workspaceRoot = createApiWorkspace(repositoryRoot);
	try {
		return await createPackageReport(repositoryRoot, workspaceRoot, config);
	} finally {
		rmSync(workspaceRoot, { recursive: true, force: true });
	}
}

function workerReportPath(workspaceRoot: string, directory: string): string {
	return join(workspaceRoot, '.worker-reports', `${directory}.api.md`);
}

function runWorkerBatch(
	repositoryRoot: string,
	workspaceRoot: string,
	packages: readonly ApiPackage[],
): Promise<void> {
	return new Promise((resolvePromise, reject) => {
		const script = fileURLToPath(import.meta.url);
		const child = spawn(
			process.execPath,
			[script, '_extract', repositoryRoot, workspaceRoot, ...packages.map(({ name }) => name)],
			{ stdio: ['ignore', 'ignore', 'pipe'] },
		);
		let stderr = '';
		child.stderr?.on('data', (chunk: Buffer) => {
			stderr += chunk.toString('utf8');
		});
		child.on('error', reject);
		child.on('close', (code) => {
			if (code === 0) resolvePromise();
			else reject(new Error(stderr.trim() || `API worker exited with status ${code}`));
		});
	});
}

function splitBatches<T>(items: readonly T[], count: number): T[][] {
	const batches: T[][] = Array.from({ length: Math.min(count, items.length) }, () => []);
	for (const [index, item] of items.entries()) {
		batches[index % batches.length]!.push(item);
	}
	return batches;
}

export async function createApiReports(
	repositoryRootInput: string,
): Promise<Record<ApiPackageName, string>> {
	const repositoryRoot = resolve(repositoryRootInput);
	const workspaceRoot = createApiWorkspace(repositoryRoot);
	try {
		const generated = new Map<ApiPackageName, string>();
		const bun = (globalThis as { Bun?: { gc(force: boolean): void } }).Bun;
		const uiConfig = API_PACKAGES.find((config) => config.name === '@yesid/ui');
		const smallPackages = API_PACKAGES.filter((config) => config.name !== '@yesid/ui');

		if (bun && smallPackages.length > 0) {
			mkdirSync(join(workspaceRoot, '.worker-reports'), { recursive: true });
			const workers = Math.min(3, Math.max(1, availableParallelism() - 1));
			const batches = splitBatches(smallPackages, workers);
			await Promise.all([
				...batches.map((batch) => runWorkerBatch(repositoryRoot, workspaceRoot, batch)),
				(async () => {
					if (!uiConfig) return;
					generated.set(uiConfig.name, await createPackageReport(repositoryRoot, workspaceRoot, uiConfig));
					bun.gc(true);
				})(),
			]);
			for (const config of smallPackages) {
				generated.set(config.name, readFileSync(workerReportPath(workspaceRoot, config.directory), 'utf8'));
			}
		} else {
			const smallReports = await Promise.all(
				smallPackages.map(async (config) => [
					config.name,
					await createPackageReport(repositoryRoot, workspaceRoot, config),
				] as const),
			);
			for (const [name, report] of smallReports) generated.set(name, report);
			if (uiConfig) {
				generated.set(uiConfig.name, await createPackageReport(repositoryRoot, workspaceRoot, uiConfig));
			}
		}

		const reports = {} as Record<ApiPackageName, string>;
		for (const { name } of API_PACKAGES) {
			reports[name] = generated.get(name)!;
		}
		return reports;
	} finally {
		rmSync(workspaceRoot, { recursive: true, force: true });
	}
}

export function writeApiReports(
	repositoryRootInput: string,
	reports: Readonly<Record<ApiPackageName, string>>,
): void {
	const repositoryRoot = resolve(repositoryRootInput);
	for (const { name: packageName } of API_PACKAGES) {
		const path = join(repositoryRoot, API_REPORT_PATHS[packageName]);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, reports[packageName], 'utf8');
	}
}

export function checkApiReports(
	repositoryRootInput: string,
	reports: Readonly<Record<ApiPackageName, string>>,
): void {
	const repositoryRoot = resolve(repositoryRootInput);
	const stale = API_PACKAGES.filter(({ name: packageName }) => {
		const path = join(repositoryRoot, API_REPORT_PATHS[packageName]);
		return !existsSync(path) || readFileSync(path, 'utf8') !== reports[packageName];
	}).map(({ name }) => API_REPORT_PATHS[name]);
	if (stale.length > 0) {
		throw new Error(`API reports are stale: ${stale.join(', ')}. Run bun run api:report.`);
	}
}

function git(
	repositoryRoot: string,
	args: readonly string[],
	allowFailure = false,
): string | undefined {
	const result = spawnSync('git', args, { cwd: repositoryRoot, encoding: 'utf8' });
	if (result.status === 0) return result.stdout;
	if (allowFailure) return undefined;
	throw new Error(result.stderr.trim() || `git ${args.join(' ')} failed`);
}

function readCurrentReports(repositoryRoot: string): Partial<Record<ApiPackageName, string>> {
	return Object.fromEntries(
		API_PACKAGES.flatMap(({ name: packageName }) => {
			const path = join(repositoryRoot, API_REPORT_PATHS[packageName]);
			return existsSync(path) ? [[packageName, readFileSync(path, 'utf8')]] : [];
		}),
	) as Partial<Record<ApiPackageName, string>>;
}

function readBaseReports(
	repositoryRoot: string,
	base: string,
): Partial<Record<ApiPackageName, string>> {
	return Object.fromEntries(
		API_PACKAGES.flatMap(({ name: packageName }) => {
			const source = git(repositoryRoot, ['show', `${base}:${API_REPORT_PATHS[packageName]}`], true);
			return source === undefined ? [] : [[packageName, source]];
		}),
	) as Partial<Record<ApiPackageName, string>>;
}

function readBaseFragments(repositoryRoot: string, base: string): Record<string, string> {
	const paths =
		git(repositoryRoot, ['ls-tree', '-r', '--name-only', base, '--', '.changes'], true)
			?.split(/\r?\n/u)
			.filter((path) => /^\.changes\/[^/]+\.md$/u.test(path)) ?? [];
	return Object.fromEntries(
		paths.map((path) => [path, git(repositoryRoot, ['show', `${base}:${path}`]) ?? '']),
	);
}

function parseBase(args: readonly string[]): string {
	const normalized = args.filter((argument) => argument !== '--');
	const index = normalized.indexOf('--base');
	const base = index === -1 ? undefined : normalized[index + 1];
	if (!base || !/^[0-9a-f]{40}$/u.test(base)) {
		throw new Error('approve requires --base followed by an exact 40-character lowercase Git SHA');
	}
	return base;
}

export async function main(args = process.argv.slice(2)): Promise<void> {
	const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
	const [command, ...rest] = args;
	if (command === 'report') {
		writeApiReports(repositoryRoot, await createApiReports(repositoryRoot));
		console.log('API reports updated');
		return;
	}
	if (command === 'check') {
		checkApiReports(repositoryRoot, await createApiReports(repositoryRoot));
		console.log('API reports current');
		return;
	}
	if (command === 'approve') {
		const base = parseBase(rest);
		git(repositoryRoot, ['cat-file', '-e', `${base}^{commit}`]);
		const result = approveRepositoryApiChanges(repositoryRoot, base);
		console.log(
			result.changedPackages.length === 0
				? 'API report approval: no post-baseline changes'
				: `API report approval: ${result.changedPackages.join(', ')} authorized by ${result.newFragments.join(', ')}`,
		);
		return;
	}
	if (command === '_extract') {
		const [rootArg, workspaceArg, ...packageNames] = rest;
		if (!rootArg || !workspaceArg || packageNames.length === 0) {
			throw new Error('Internal _extract requires repository root, workspace root, and package names');
		}
		const bun = (globalThis as { Bun?: { gc(force: boolean): void } }).Bun;
		for (const packageName of packageNames) {
			const config = API_PACKAGES.find((candidate) => candidate.name === packageName);
			if (!config) throw new Error(`Unknown released package ${packageName}`);
			const report = await createPackageReport(rootArg, workspaceArg, config);
			writeFileSync(workerReportPath(workspaceArg, config.directory), report, 'utf8');
			bun?.gc(true);
		}
		return;
	}
	throw new Error('usage: bun tools/api-authority.ts <report|check|approve --base SHA>');
}

if (import.meta.main) {
	main().catch((error: unknown) => {
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	});
}

export function approveRepositoryApiChanges(repositoryRoot: string, base: string): ApiApprovalResult {
	return authorizeApiChanges({
		baseReports: readBaseReports(repositoryRoot, base),
		currentReports: readCurrentReports(repositoryRoot),
		baseFragments: readBaseFragments(repositoryRoot, base),
		currentFragments: Object.fromEntries(
			readChangeFragmentInputs(repositoryRoot).map(({ path, source }) => [path, source]),
		),
	});
}

export function authorizeApiChanges(input: ApiApprovalInput): ApiApprovalResult {
	const firstBaseline = API_PACKAGES.every(
		({ name: packageName }) => input.baseReports[packageName] === undefined,
	);
	const changedPackages = firstBaseline
		? []
		: API_PACKAGES.map(({ name }) => name).filter(
				(packageName) => input.currentReports[packageName] !== input.baseReports[packageName],
			);

	const newFragments = Object.keys(input.currentFragments)
		.filter((path) => input.baseFragments[path] === undefined)
		.sort();
	const parsedFragments = parseChangeFragments(
		Object.entries(input.currentFragments).map(([path, source]) => ({ path, source })),
	);
	const authorizedPackages = new Set(
		parsedFragments
			.filter((candidate) => newFragments.includes(candidate.path))
			.flatMap((candidate) => [...candidate.packages.keys()]),
	);
	const missing = changedPackages.filter((packageName) => !authorizedPackages.has(packageName));
	if (missing.length > 0) {
		throw new Error(`API report changes require a new release fragment for: ${missing.join(', ')}`);
	}

	return { changedPackages, newFragments };
}

function usesNonPublicSymbolName(name: string): boolean {
	if (name.startsWith('_')) return true;
	if (name.split(/[_-]/u).some((part) => /^(?:tests?|internal)$/iu.test(part))) return true;
	return (
		/^(?:tests?|internal)(?:$|[A-Z])/u.test(name) ||
		/(?:^|[a-z0-9])(?:Tests?|Internal)(?:$|[A-Z])/u.test(name)
	);
}

export function validatePublicSymbols(symbols: readonly PublicSymbol[]): void {
	for (const symbol of symbols) {
		const context = `${symbol.packageName}${symbol.subpath === '.' ? '' : `/${symbol.subpath.slice(2)}`}`;
		if (symbol.releaseTag?.toLowerCase() === 'internal') {
			throw new Error(`${context} export ${symbol.name} is marked @internal`);
		}
		if (usesNonPublicSymbolName(symbol.name)) {
			throw new Error(`${context} export ${symbol.name} uses a test/internal public name`);
		}
	}
}
