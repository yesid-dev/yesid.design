import { pbkdf2Sync } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { checkPasswordBreach, hashPassword, PASSWORD_MAX_LENGTH, verifyPassword } from './password';

const PASSWORD = 'correct horse battery staple';
const UNICODE = 'ﬁancé Ⅻ mañana';

/** A hash in the stored format at any iteration count, from Node's own PBKDF2. */
function nodeHash(password: string, iterations: number): string {
	const salt = Buffer.alloc(16, 7);
	const digest = pbkdf2Sync(password.normalize('NFKC'), salt, iterations, 32, 'sha256');
	return `pbkdf2-sha256$${iterations}$${salt.toString('base64')}$${digest.toString('base64')}`;
}

describe('password hashing', () => {
	it('round-trips in the format both products store', async () => {
		const hash = await hashPassword(PASSWORD);
		expect(hash).toMatch(/^pbkdf2-sha256\$100000\$[A-Za-z0-9+/]{22}==\$[A-Za-z0-9+/]{43}=$/u);
		expect(await verifyPassword({ password: PASSWORD, hash })).toEqual({ ok: true, needsRehash: false });
		expect(await verifyPassword({ password: `${PASSWORD}!`, hash })).toEqual({ ok: false, needsRehash: false });
		expect(await hashPassword(PASSWORD)).not.toBe(hash);
	});

	it('matches Node PBKDF2 at the preferred parameters', async () => {
		expect(await verifyPassword({ password: PASSWORD, hash: nodeHash(PASSWORD, 100_000) })).toEqual({ ok: true, needsRehash: false });
	});

	// Written by each product's hashPassword: yesid.login feat/auth-sms 5873330, Pauso main b9c898b.
	it.each([
		['yesid.login', PASSWORD, 'pbkdf2-sha256$100000$LgO1fdyTKf+el7L6R8Kh/Q==$ivLfqIvifAcH8+c+Em6PG3hwyrcLQ1VbAo/gY+5kyQg='],
		['yesid.login', UNICODE, 'pbkdf2-sha256$100000$E8APwX7wcFU7P4D1a8tMlA==$GeAN9zX7ASnZ2v08Xd2Wj5kFcFTnChqP8DAzw+0w878='],
		['Pauso', PASSWORD, 'pbkdf2-sha256$100000$XIOEHgQ6Yn/vF9tQ0kQi1w==$NIX9uOAKqNjgR2Iye6m7yh5kAKophql2+hyKTRCnv9E='],
		['Pauso', UNICODE, 'pbkdf2-sha256$100000$ApkAm9fpt8L1mqCpIwAtTQ==$aPSOd7ufReGUvqw/+A9ISwhc4D4cLr5CXkHaUtyBueg='],
	])('verifies a hash %s stored for %j', async (_product, password, hash) => {
		expect(await verifyPassword({ password, hash })).toEqual({ ok: true, needsRehash: false });
		expect(await verifyPassword({ password: password.toUpperCase(), hash })).toEqual({ ok: false, needsRehash: false });
	});

	it('normalizes to NFKC, so composed and decomposed forms agree', async () => {
		const hash = await hashPassword('café');
		expect((await verifyPassword({ password: 'café', hash })).ok).toBe(true);
	});

	it('asks for a rehash after a match with weaker parameters, and only after a match', async () => {
		const weak = nodeHash(PASSWORD, 50_000);
		expect(await verifyPassword({ password: PASSWORD, hash: weak })).toEqual({ ok: true, needsRehash: true });
		expect(await verifyPassword({ password: 'wrong password', hash: weak })).toEqual({ ok: false, needsRehash: false });
	});

	const good = nodeHash(PASSWORD, 100_000);
	const [, , salt, digest] = good.split('$');
	it.each([
		['an empty hash', ''],
		['an unknown scheme', good.replace('pbkdf2-sha256', 'pbkdf2-sha1')],
		['a scheme in another case', good.replace('pbkdf2-sha256', 'PBKDF2-SHA256')],
		['a trailing field', `${good}$x`],
		['a missing digest', `pbkdf2-sha256$100000$${salt}`],
		['too many iterations', nodeHash(PASSWORD, 100_000).replace('$100000$', '$100001$')],
		['too few iterations', nodeHash(PASSWORD, 9_999)],
		['a leading zero', good.replace('$100000$', '$0100000$')],
		['a signed count', good.replace('$100000$', '$+100000$')],
		['an exponent', good.replace('$100000$', '$1e5$')],
		['a short salt', `pbkdf2-sha256$100000$${Buffer.alloc(8).toString('base64')}$${digest}`],
		['unpadded base64', `pbkdf2-sha256$100000$${salt?.replaceAll('=', '')}$${digest}`],
		['base64url', good.replaceAll('+', '-').replaceAll('/', '_')],
		['a truncated digest', `pbkdf2-sha256$100000$${salt}$${digest?.slice(0, 20)}`],
		['whitespace in base64', `pbkdf2-sha256$100000$ ${salt}$${digest}`],
		['an oversized hash', `${good}${'A'.repeat(600)}`],
		['the prototype key', `__proto__$100000$${salt}$${digest}`],
	])('never verifies %s', async (_case, hash) => {
		expect(await verifyPassword({ password: PASSWORD, hash })).toEqual({ ok: false, needsRehash: false });
	});

	it('bounds the password length', async () => {
		await expect(hashPassword('')).rejects.toThrow(RangeError);
		await expect(hashPassword('x'.repeat(PASSWORD_MAX_LENGTH + 1))).rejects.toThrow(RangeError);
		const longest = 'x'.repeat(PASSWORD_MAX_LENGTH);
		const hash = await hashPassword(longest);
		expect((await verifyPassword({ password: longest, hash })).ok).toBe(true);
		expect(await verifyPassword({ password: '', hash })).toEqual({ ok: false, needsRehash: false });
		expect(await verifyPassword({ password: `${longest}x`, hash })).toEqual({ ok: false, needsRehash: false });
	});
});

describe('checkPasswordBreach', () => {
	/** SHA-1 of PASSWORD in uppercase hex, the form the range API uses (a fixed vector). */
	const sha1 = 'ABF7AAD6438836DBE526AA231ABDE2D0EEF74D42';
	const prefix = sha1.slice(0, 5);
	const suffix = sha1.slice(5);

	function range(body: string, status = 200) {
		return vi.fn(async (_input: string, _init?: RequestInit) => new Response(body, { status }));
	}

	it('sends only the five-character prefix, asking for padding', async () => {
		const fetch = range(`${suffix}:42\r\n`);
		expect(await checkPasswordBreach(PASSWORD, { fetch })).toBe('breached');
		expect(fetch).toHaveBeenCalledOnce();
		const [url, init] = fetch.mock.calls[0]!;
		expect(url).toBe(`https://api.pwnedpasswords.com/range/${prefix}`);
		expect(new Headers(init?.headers).get('Add-Padding')).toBe('true');
		expect(JSON.stringify([url, init])).not.toContain(suffix);
		expect(JSON.stringify([url, init])).not.toContain(PASSWORD);
	});

	it.each([
		['a listed suffix in lowercase', `0000000000000000000000000000000000A:1\n${suffix.toLowerCase()}:3`, 'breached'],
		['a padding row for the suffix', `${suffix}:0`, 'clear'],
		['no row for the suffix', '0000000000000000000000000000000000A:12', 'clear'],
		['an empty body', '', 'unavailable'],
		['a malformed count', `${suffix}:many`, 'unavailable'],
		['a missing count', suffix, 'unavailable'],
		['an HTML page', '<html><body>Maintenance</body></html>', 'unavailable'],
		['a JSON error', '{"error":"rate limited"}', 'unavailable'],
		['one malformed row among valid ones', `0000000000000000000000000000000000A:1\nnot a row\n${suffix}:0`, 'unavailable'],
	] as const)('reads %s', async (_case, body, expected) => {
		expect(await checkPasswordBreach(PASSWORD, { fetch: range(body) })).toBe(expected);
	});

	it('is unavailable on a refusal, a network error or a timeout', async () => {
		expect(await checkPasswordBreach(PASSWORD, { fetch: range('', 503) })).toBe('unavailable');
		expect(await checkPasswordBreach(PASSWORD, { fetch: async () => Promise.reject(new TypeError('offline')) })).toBe('unavailable');
		const hang = () => new Promise<Response>(() => {});
		expect(await checkPasswordBreach(PASSWORD, { fetch: hang, timeoutMs: 20 })).toBe('unavailable');
	});

	it('aborts the request when it times out', async () => {
		let signal: AbortSignal | undefined;
		const fetch = (_input: string, init?: RequestInit) => {
			signal = init?.signal ?? undefined;
			return new Promise<Response>(() => {});
		};
		await checkPasswordBreach(PASSWORD, { fetch, timeoutMs: 20 });
		expect(signal?.aborted).toBe(true);
	});
});
