/**
 * Password hashing and breach screening.
 *
 * Hashes are self-describing: `<scheme>$<fields>`. The preferred scheme today is
 * `pbkdf2-sha256$<iterations>$<salt base64>$<digest base64>` with a 16-byte salt, a 32-byte
 * digest and 100 000 iterations, the most workerd allows (it refuses more). Both products wrote
 * exactly this format before this package. A later scheme (Argon2id, once workerd offers it) is
 * added beside it: every stored hash keeps verifying, and `verifyPassword` reports `needsRehash`
 * so the product stores the preferred hash on the person's next successful sign-in.
 *
 * Breach screening asks Have I Been Pwned by k-anonymity: only the first five hex characters of
 * the password's SHA-1 leave the process, with response padding, and nothing about the password
 * is logged.
 */
import { fromBase64, timingSafeEqual, toBase64, toHex, utf8 } from './bytes';
import { fetchWithin, type FetchLike } from './request';

export type { FetchLike };

/** The longest password accepted, in UTF-16 code units, before normalization. */
export const PASSWORD_MAX_LENGTH = 128;

const MAX_HASH_LENGTH = 512;

export interface PasswordVerification {
	/** The password matches the stored hash. */
	readonly ok: boolean;
	/** The password matches, but the hash is not in the preferred scheme or parameters. */
	readonly needsRehash: boolean;
}

interface Scheme {
	/** Verifies against the fields after the scheme name, or undefined when they are malformed. */
	verify(password: string, fields: readonly string[]): Promise<PasswordVerification | undefined>;
}

const PBKDF2_SCHEME = 'pbkdf2-sha256';
const PBKDF2_ITERATIONS = 100_000;
/** Lower counts still verify, with needsRehash, so a hash written with weaker parameters can move up. */
const PBKDF2_MIN_ITERATIONS = 10_000;
const PBKDF2_SALT_BYTES = 16;
const PBKDF2_DIGEST_BYTES = 32;

async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
	const material = await crypto.subtle.importKey('raw', utf8(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
	const length = PBKDF2_DIGEST_BYTES * 8;
	const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, length);
	return new Uint8Array(bits);
}

const pbkdf2Sha256: Scheme = {
	async verify(password, fields) {
		const [rounds, saltText, digestText, ...rest] = fields;
		if (rest.length > 0 || rounds === undefined || !/^[1-9]\d{0,8}$/u.test(rounds)) return undefined;
		const iterations = Number(rounds);
		if (iterations < PBKDF2_MIN_ITERATIONS || iterations > PBKDF2_ITERATIONS) return undefined;
		const salt = fromBase64(saltText ?? '', PBKDF2_SALT_BYTES);
		const expected = fromBase64(digestText ?? '', PBKDF2_DIGEST_BYTES);
		if (!salt || !expected) return undefined;
		const ok = timingSafeEqual(await pbkdf2(password, salt, iterations), expected);
		return { ok, needsRehash: ok && iterations !== PBKDF2_ITERATIONS };
	},
};

/** Every scheme that still verifies. Add a scheme here; never remove one that stored hashes use. */
const SCHEMES: Readonly<Record<string, Scheme>> = { [PBKDF2_SCHEME]: pbkdf2Sha256 };
/** The scheme new hashes use. A scheme other than this one verifies with needsRehash. */
const PREFERRED_SCHEME = PBKDF2_SCHEME;

function assertLength(password: string): void {
	if (password.length === 0 || password.length > PASSWORD_MAX_LENGTH) {
		throw new RangeError('Password length out of bounds');
	}
}

/** A new hash in the preferred scheme, with a fresh random salt. */
export async function hashPassword(password: string): Promise<string> {
	assertLength(password);
	const salt = crypto.getRandomValues(new Uint8Array(PBKDF2_SALT_BYTES));
	const digest = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
	return `${PBKDF2_SCHEME}$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(digest)}`;
}

/**
 * Checks `password` against a stored `hash`. A malformed, truncated or unknown hash never
 * verifies. When `needsRehash` is true, store `await hashPassword(password)` in place of the old
 * hash before finishing the sign-in.
 */
export async function verifyPassword(input: {
	readonly password: string;
	readonly hash: string;
}): Promise<PasswordVerification> {
	const refused = { ok: false, needsRehash: false };
	const { password, hash } = input;
	if (password.length === 0 || password.length > PASSWORD_MAX_LENGTH || hash.length > MAX_HASH_LENGTH) return refused;
	const [name = '', ...fields] = hash.split('$');
	const scheme = Object.hasOwn(SCHEMES, name) ? SCHEMES[name] : undefined;
	const result = scheme ? await scheme.verify(password, fields) : undefined;
	if (!result) return refused;
	return { ok: result.ok, needsRehash: result.ok && (result.needsRehash || name !== PREFERRED_SCHEME) };
}

export type BreachCheck = 'breached' | 'clear' | 'unavailable';

export interface BreachCheckOptions {
	readonly fetch?: FetchLike;
	/** Defaults to 2 500 ms. */
	readonly timeoutMs?: number;
}

const PWNED_RANGE_URL = 'https://api.pwnedpasswords.com/range/';
const PWNED_TIMEOUT_MS = 2_500;

/**
 * Screens a password against Have I Been Pwned. Any error, timeout, refusal or malformed reply is
 * `'unavailable'`; the product decides whether that blocks the person.
 */
export async function checkPasswordBreach(password: string, options: BreachCheckOptions = {}): Promise<BreachCheck> {
	const hash = toHex(
		new Uint8Array(await crypto.subtle.digest('SHA-1', utf8(password.normalize('NFKC')))),
	).toUpperCase();
	const suffix = hash.slice(5);
	try {
		return await fetchWithin(
			options.fetch,
			PWNED_RANGE_URL + hash.slice(0, 5),
			{ method: 'GET', headers: { 'Add-Padding': 'true', 'User-Agent': 'yesid-auth-password-check' } },
			options.timeoutMs ?? PWNED_TIMEOUT_MS,
			async (response): Promise<BreachCheck> => {
				if (!response.ok) return 'unavailable';
				let result: BreachCheck | undefined;
				for (const line of (await response.text()).split(/\r?\n/u)) {
					const row = line.trim();
					if (!row) continue;
					// Anything but `<35 hex>:<count>` is not a range reply (a proxy page, an error body).
					const match = /^([0-9A-Fa-f]{35}):(\d+)$/u.exec(row);
					if (!match) return 'unavailable';
					result ??= 'clear';
					// Padding rows carry a zero count.
					if (match[1]!.toUpperCase() === suffix && Number(match[2]) > 0) result = 'breached';
				}
				// A real reply always has rows, padding included.
				return result ?? 'unavailable';
			},
		);
	} catch {
		return 'unavailable';
	}
}
