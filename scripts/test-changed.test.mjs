import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { changedFiles, selectSpecs, selectUnits, changedUnitArgs, repositoryArgs, selectUnitFileTests, routeDependents, routeRules, specSource } from './test-changed.mjs';
import config from './test-changed.config.json' with { type: 'json' };

const available = ['tests/a.spec.ts', 'tests/b.spec.ts'];
const rules = [{ prefix: 'src/a/', specs: ['a.spec.ts'] }];
test('direct specs, mapped app paths, Windows separators, union and deduplication', () => {
	assert.deepEqual(selectSpecs(['src\\a\\page.svelte', 'tests/b.spec.ts', 'tests/a.spec.ts'], available, rules).specs, available);
	assert.deepEqual(selectSpecs(['src/a/page.svelte'], available, rules).specs, [available[0]]);
});
test('unknown/shared/deleted spec paths fail closed; clean tree and --all are explicit', () => {
	for (const path of ['src/new/page.svelte', 'packages/ui/index.ts', 'tests/deleted.spec.ts', 'bun.lock']) {
		assert.deepEqual(selectSpecs([path], available, rules).specs, available);
	}
	assert.deepEqual(selectSpecs([], available, rules).specs, []);
	assert.deepEqual(selectSpecs([], available, rules, true).specs, available);
	assert.throws(() => selectSpecs(['unknown.ts'], [], rules), /empty fallback/);
	assert.throws(() => selectSpecs([], [], rules, true), /empty fallback/);
	assert.throws(() => selectSpecs(['src/a/foo'], available, [{ prefix: 'src/a/', specs: ['missing.spec.ts'] }]));
});
test('workspace selection includes transitive consumers and conservative root fallback', () => {
	const packages = [
		{ name: 'core', path: 'packages/core', scripts: { test: 'vitest run' } },
		{ name: 'ui', path: 'packages/ui', dependencies: { core: '*' }, scripts: { test: 'vitest run' } },
		{ name: 'web', path: 'apps/web', devDependencies: { ui: '*' }, scripts: { test: 'vitest run' } },
	];
	assert.deepEqual(selectUnits(['packages/core/a.ts'], packages), packages);
	assert.deepEqual(selectUnits(['apps/web/a.ts'], packages), [packages[2]]);
	assert.deepEqual(selectUnits(['package.json'], packages), packages.map(pkg => ({ ...pkg, fullTest: true })));
	assert.ok(selectUnits(['packages/core/data.json'], packages).every(pkg => pkg.fullTest));
	assert.ok(selectUnits(['packages/core/scripts/generate.ts'], packages).every(pkg => pkg.fullTest));
	assert.ok(selectUnits(['packages/core/source.ts'], packages).every(pkg => !pkg.fullTest));
	assert.deepEqual(selectUnits([], packages), []);
});
test('Git baseline includes committed, staged, unstaged, deleted, renamed and untracked paths', () => {
	const root = mkdtempSync(join(tmpdir(), 'test-changed-'));
	const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
	try {
		git('init', '-q'); git('config', 'user.email', 'test@example.com'); git('config', 'user.name', 'Test');
		for (const name of ['rename.ts', 'delete.ts', 'unstaged.ts', 'staged-only.ts', 'committed-cancelled.ts']) writeFileSync(join(root, name), 'before');
		git('add', '.'); git('commit', '-qm', 'test: baseline');
		const base = git('rev-parse', 'HEAD'); git('update-ref', 'refs/remotes/origin/main', base);
		writeFileSync(join(root, 'committed.ts'), 'committed');
		writeFileSync(join(root, 'committed-cancelled.ts'), 'after');
		git('add', 'committed.ts', 'committed-cancelled.ts'); git('commit', '-qm', 'test: change');
		writeFileSync(join(root, 'committed-cancelled.ts'), 'before'); git('add', 'committed-cancelled.ts');
		git('mv', 'rename.ts', 'renamed.ts'); git('rm', 'delete.ts');
		writeFileSync(join(root, 'staged-only.ts'), 'staged'); git('add', 'staged-only.ts');
		writeFileSync(join(root, 'staged-only.ts'), 'before');
		writeFileSync(join(root, 'unstaged.ts'), 'after'); writeFileSync(join(root, 'untracked file.ts'), 'new');
		const result = changedFiles(root);
		assert.equal(result.base, base);
		assert.equal(changedFiles(root, 'HEAD').base, git('rev-parse', 'HEAD'));
		assert.deepEqual(result.files, ['committed-cancelled.ts', 'committed.ts', 'delete.ts', 'rename.ts', 'renamed.ts', 'staged-only.ts', 'unstaged.ts', 'untracked file.ts']);
	} finally { rmSync(root, { recursive: true, force: true }); }
});

test('CLI propagates owning-suite failures and --all works without an origin/main ref', () => {
	const root = mkdtempSync(join(tmpdir(), 'test-changed-cli-'));
	const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
	const manifest = (path, scripts) => writeFileSync(join(root, path), JSON.stringify({ name: path, scripts }));
	const source = `import { main } from ${JSON.stringify(new URL('./test-changed.mjs', import.meta.url).href)};
		try { main(${JSON.stringify(root)}, JSON.parse(process.argv[1])); }
		catch (error) { console.error(error.message); process.exitCode = error.exitCode ?? 1; }`;
	const invoke = args => spawnSync(process.execPath, ['--input-type=module', '-e', source, JSON.stringify(args)], { encoding: 'utf8' });
	try {
		mkdirSync(join(root, config.specDir), { recursive: true });
		mkdirSync(join(root, 'apps/fixture'), { recursive: true });
		writeFileSync(join(root, config.specDir, 'fixture.spec.ts'), '// fixture');
		manifest('package.json', { 'test:changed:selection': 'node -e "process.exit(0)"', test: 'node -e "process.exit(9)"' });
		manifest('apps/fixture/package.json', { test: 'node -e "process.exit(7)"' });
		git('init', '-q'); git('config', 'user.email', 'test@example.com'); git('config', 'user.name', 'Test');
		git('add', '.'); git('commit', '-qm', 'test: baseline');
		git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD').trim());
		writeFileSync(join(root, 'apps/fixture/source.ts'), 'export const changed = true;');
		const owning = invoke([]);
		assert.equal(owning.status, 7, owning.stdout + owning.stderr);
		assert.match(owning.stdout, /full owning suite/);
		git('update-ref', '-d', 'refs/remotes/origin/main');
		const full = invoke(['--all']);
		assert.equal(full.status, 9, full.stdout + full.stderr);
		const missing = invoke([]);
		assert.equal(missing.status, 1);
		assert.match(missing.stderr, /origin\/main/);
	} finally { rmSync(root, { recursive: true, force: true }); }
});
test('a Gallery route selects every spec that names it or a route built from it', () => {
	const root = fileURLToPath(new URL('../', import.meta.url));
	const names = readdirSync(join(root, config.specDir)).filter(name => name.endsWith('.spec.ts'));
	const specs = names.map(name => `${config.specDir}/${name}`);
	const sources = Object.fromEntries(names.map(name => [name, specSource(root, `${config.specDir}/${name}`, config.app)]));
	const dependents = routeDependents(root, config);
	const rules = routeRules(dependents, sources, config);
	const selected = path => selectSpecs([`${config.routesDir}/${path}`], specs, rules).specs.map(spec => spec.slice(config.specDir.length + 1));
	const visits = (route, name) => new RegExp(`['"\`]/${route.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=['"\`/?#])`).test(sources[name]);
	for (const [route, routes] of Object.entries(dependents)) {
		const chosen = selected(`${route}/+page.svelte`);
		for (const name of config.everyRouteSpecs) assert.ok(chosen.includes(name), route);
		for (const name of names) if (routes.some(each => visits(each, name))) assert.ok(chosen.includes(name), `${route}: ${name}`);
	}
	assert.ok(selected('station-tabs/+page.svelte').length < names.length / 4);
	for (const name of ['site-header.spec.ts', 'header-seams.spec.ts', 'streamed-header.spec.ts']) assert.ok(selected('site-header/+page.svelte').includes(name), name);
	// Two other routes render this route's fixture.
	for (const name of ['reading-frame.spec.ts', 'reading-frame-fill.spec.ts']) assert.ok(selected('reading-surfaces/fixture.ts').includes(name), name);
	assert.equal(selected('+layout.svelte').length, names.length);
});

test('route selection follows nested helpers, barrels, aliases and indirect importers, and fails open', () => {
	const root = mkdtempSync(join(tmpdir(), 'test-changed-routes-'));
	const layout = { app: 'app', routesDir: 'app/src/routes', everyRouteSpecs: ['every.spec.ts'] };
	const write = (path, source) => { mkdirSync(join(root, path, '..'), { recursive: true }); writeFileSync(join(root, path), source); };
	try {
		write('app/tests/deep.spec.ts', "import { url } from './helpers';");
		write('app/tests/helpers/index.ts', "export * from './urls.js';");
		write('app/tests/helpers/urls.js', "import { base } from '#lib/base.js'; import './urls.js';");
		write('app/src/lib/base.ts', "export const base = '/shared';");
		write('app/src/lib/Wrapper.svelte', "<script>import Page from '../routes/shared/+page.svelte';</script>");
		write('app/src/routes/shared/+page.svelte', '');
		write('app/src/routes/user/[lang]/+page.svelte', "<script>import Wrapper from '#lib/Wrapper.svelte';</script>");
		write('app/src/routes/unnamed/+page.svelte', '');
		write('app/src/routes/data/table.json', '{}');
		write('app/src/routes/data/look.css', '');
		write('app/src/routes/chart/+page.svelte', "<script>import table from '../data/table.json';</script>");
		write('app/src/routes/chart/chart.css', "@import '../data/look.css';");
		for (const [folder, importer] of [['laidout', 'routes/+layout.svelte'], ['home', 'routes/+page.svelte'], ['hooked', 'hooks.client.ts'], ['loose', 'lib/unused.ts']]) {
			write(`app/src/routes/${folder}/util.ts`, '');
			write(`app/src/${importer}`, `<script>import '${importer.startsWith('routes/') ? './' : importer.startsWith('lib/') ? '../routes/' : './routes/'}${folder}/util.js';</script>`);
		}
		const dependents = routeDependents(root, layout);
		assert.deepEqual(dependents, { chart: ['chart'], data: ['data', 'chart'], shared: ['shared', 'user'], unnamed: ['unnamed'], user: ['user'] });
		const deep = specSource(root, 'app/tests/deep.spec.ts', 'app');
		const rules = routeRules(dependents, { 'deep.spec.ts': deep, 'user.spec.ts': "goto('/user/en')", 'every.spec.ts': '' }, layout);
		assert.deepEqual(rules, [
			{ prefix: 'app/src/routes/shared/', specs: ['deep.spec.ts', 'user.spec.ts', 'every.spec.ts'] },
			{ prefix: 'app/src/routes/user/', specs: ['user.spec.ts', 'every.spec.ts'] },
		]);
	} finally { rmSync(root, { recursive: true, force: true }); }
});

test('changed Vitest arguments preserve existing worker limits without duplicate flags', () => {
    assert.deepEqual(changedUnitArgs('node prepare.mjs && vitest run --maxWorkers=4', 'abc'),
        ['run', 'test', '--changed', 'abc', '--passWithNoTests']);
    assert.equal(changedUnitArgs('vitest run', 'abc').filter(arg => arg.startsWith('--maxWorkers')).length, 1);
});

test('filesystem and generated inputs retain token, UI and repository contract coverage', () => {
	const packages = ['packages/tokens', 'packages/motion', 'packages/ui', 'apps/gallery']
		.map(path => ({ path, name: path, scripts: { test: 'vitest run' } }));
	const tokens = selectUnits(['packages/tokens/tokens.json'], packages, false, config.generatedInputs);
	assert.equal(tokens.length, packages.length);
	assert.ok(tokens.every(pkg => pkg.fullTest));
	for (const path of ['LICENSE', 'packages/ui/package.json', 'tools/release.ts', 'new-root-contract.json']) {
		assert.ok(!repositoryArgs([path], 'abc', config.repositoryGraphPrefixes).includes('--changed'), path);
	}
	assert.ok(repositoryArgs(['apps/gallery/src/routes/data-page/+page.svelte'], 'abc', config.repositoryGraphPrefixes).includes('--changed'));
	assert.ok(selectUnitFileTests(['packages/ui/src/new-rune.svelte.ts'], config.unitFileTests)
		.some(rule => rule.tests.includes('src/rune-modules.test.ts')));
});

test('browser edits retain filesystem discovery when an empty and populated spec change together', () => {
    const files = ['apps/gallery/tests/browser/data-page.spec.ts', 'apps/gallery/tests/browser/empty.spec.ts'];
    const checks = selectUnitFileTests(files, config.repositoryFileTests);
    assert.ok(checks.some(rule => rule.tests.includes('tests/repository/contracts/package-contracts.test.ts')));
});
