import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { checkPreparedRelease, packRelease, prepareRelease } from './release-core.js';

interface ReleaseArguments {
	command: 'prepare' | 'check';
	version: string;
	tag?: string;
}

interface PackArguments {
	tag: string;
	repository: string;
	checkout?: string;
}

const USAGE = 'usage: bun tools/release.ts <prepare|check> --version <exact SemVer>, or pack --tag <tag> --repository <owner/name> [--checkout <path>]';

function singleValue(
	values: readonly string[] | undefined,
	onDuplicate: () => never,
	onMissingValue: () => never,
): string | undefined {
	if (!values || values.length === 0) return undefined;
	if (values.length > 1) onDuplicate();
	const value = values[0];
	if (!value || value.startsWith('--')) onMissingValue();
	return value;
}

function unknownOptionFromError(error: unknown): string | undefined {
	if (!(error instanceof Error)) return undefined;
	return error.message.match(/Unknown option '([^']+)'/u)?.[1];
}

function parseReleaseArguments(command: 'prepare' | 'check', rest: readonly string[]): ReleaseArguments {
	let values: { version?: string[]; tag?: string[] };
	let positionals: string[];
	try {
		({ values, positionals } = parseArgs({
			args: [...rest],
			strict: true,
			allowPositionals: true,
			options: {
				version: { type: 'string', multiple: true },
				tag: { type: 'string', multiple: true },
			},
		}));
	} catch (error) {
		const unknown = unknownOptionFromError(error);
		if (unknown) throw new Error(`Unknown release argument: ${unknown}`);
		const missing = error instanceof Error ? error.message.match(/Option '(--[^']+)' argument is missing/u)?.[1] : undefined;
		if (missing) throw new Error(`${missing} requires a value`);
		throw error;
	}
	if (positionals.length > 0) {
		throw new Error(`Unknown release argument: ${positionals[0]}`);
	}
	const version = singleValue(
		values.version,
		() => { throw new Error('--version may only be provided once'); },
		() => { throw new Error('--version requires a value'); },
	);
	const tag = singleValue(
		values.tag,
		() => { throw new Error('--tag may only be provided once'); },
		() => { throw new Error('--tag requires a value'); },
	);
	if (!version) {
		throw new Error(`${command} requires --version followed by an exact SemVer`);
	}
	if (command === 'prepare' && tag !== undefined) throw new Error('prepare does not accept --tag');
	return tag === undefined ? { command, version } : { command, version, tag };
}

function parsePackArguments(rest: readonly string[]): PackArguments {
	let values: { tag?: string[]; repository?: string[]; checkout?: string[] };
	try {
		({ values } = parseArgs({
			args: [...rest],
			strict: true,
			allowPositionals: false,
			options: {
				tag: { type: 'string', multiple: true },
				repository: { type: 'string', multiple: true },
				checkout: { type: 'string', multiple: true },
			},
		}));
	} catch {
		throw new Error(USAGE);
	}
	const fail: () => never = () => { throw new Error(USAGE); };
	const tag = singleValue(values.tag, fail, fail);
	const repository = singleValue(values.repository, fail, fail);
	const checkout = singleValue(values.checkout, fail, fail);
	if (!tag || !repository) throw new Error(USAGE);
	return checkout === undefined ? { tag, repository } : { tag, repository, checkout };
}

export function runReleaseCommand(
	args: readonly string[],
	repositoryRootInput: string,
): string {
	const repositoryRoot = resolve(repositoryRootInput);
	const normalized = args.filter((argument) => argument !== '--');
	const [command, ...rest] = normalized;
	if (command === 'pack') {
		const { tag, repository, checkout } = parsePackArguments(rest);
		const tarballs = packRelease(checkout ?? repositoryRoot, { tag, repository });
		return `Packed ${tarballs.length} packages for ${tag} into dist`;
	}
	if (command !== 'prepare' && command !== 'check') {
		throw new Error(USAGE);
	}
	const parsed = parseReleaseArguments(command, rest);
	if (parsed.command === 'prepare') {
		prepareRelease(repositoryRoot, parsed.version);
		return `Release ${parsed.version} prepared`;
	}
	checkPreparedRelease(repositoryRoot, { version: parsed.version, tag: parsed.tag });
	return parsed.tag
		? `Release ${parsed.version} is prepared for ${parsed.tag}`
		: `Release ${parsed.version} is prepared`;
}

export function main(args = process.argv.slice(2)): void {
	const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
	console.log(runReleaseCommand(args, repositoryRoot));
}

if (import.meta.main) {
	try {
		main();
	} catch (error: unknown) {
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	}
}
