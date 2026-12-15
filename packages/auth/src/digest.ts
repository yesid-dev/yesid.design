/**
 * Keyed digests: a value such as a recovery code, a one-time code or an address is stored or
 * counted without being stored, and a leaked row cannot be brute-forced offline without the
 * product's secret. Each digest is bound to a domain (its purpose), so a digest made for one
 * purpose never matches another.
 *
 * The current format is `kd1:` followed by unpadded base64url of HMAC-SHA256. Its key is derived
 * from the product secret with HKDF-SHA256 per domain, and the value's parts are length-prefixed,
 * so neither a domain nor a part can run into the next. The two formats the products stored
 * before this package have named functions of their own, to read existing rows.
 */
import { timingSafeEqual, toBase64Url, toHex, utf8 } from './bytes';

export { timingSafeEqual };

const CURRENT_PREFIX = 'kd1:';
const HKDF_SALT = utf8('yesid.auth keyed digest v1');
const DOMAIN = /^[a-z0-9][a-z0-9._:-]{0,63}$/u;
const MIN_SECRET_BYTES = 32;

function secretBytes(secret: string, minimum: number): Uint8Array<ArrayBuffer> {
	const bytes = utf8(secret);
	// An empty or short secret would key every digest with guessable material.
	if (bytes.length < minimum) throw new RangeError(`A digest secret must be at least ${minimum} bytes`);
	return bytes;
}

function encodeParts(value: string | readonly string[]): Uint8Array<ArrayBuffer> {
	const parts = (typeof value === 'string' ? [value] : value).map(utf8);
	const out = new Uint8Array(parts.reduce((length, part) => length + 4 + part.length, 0));
	const view = new DataView(out.buffer);
	let offset = 0;
	for (const part of parts) {
		view.setUint32(offset, part.length);
		out.set(part, offset + 4);
		offset += 4 + part.length;
	}
	return out;
}

async function sign(key: CryptoKey, message: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
	return new Uint8Array(await crypto.subtle.sign('HMAC', key, message));
}

async function hkdfKey(secret: Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>, info: string): Promise<CryptoKey> {
	const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
	return crypto.subtle.deriveKey(
		{ name: 'HKDF', hash: 'SHA-256', salt, info: utf8(info) },
		base,
		{ name: 'HMAC', hash: 'SHA-256', length: 256 },
		false,
		['sign'],
	);
}

function hmacKey(secret: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
	return crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}

/**
 * The current keyed digest of `value` for `domain`: `kd1:<base64url>`. Pass a list for a value
 * made of several fields (such as user, phone and code); the list is encoded unambiguously.
 * `domain` is lowercase letters, digits and `.`, `:`, `_` or `-`, at most 64 characters, and the
 * secret at least 32 bytes.
 */
export async function keyedDigest(secret: string, domain: string, value: string | readonly string[]): Promise<string> {
	if (!DOMAIN.test(domain)) throw new RangeError('A digest domain must match [a-z0-9][a-z0-9._:-]{0,63}');
	const key = await hkdfKey(secretBytes(secret, MIN_SECRET_BYTES), HKDF_SALT, domain);
	return CURRENT_PREFIX + toBase64Url(await sign(key, encodeParts(value)));
}

/** Whether `stored` is the current keyed digest of `value` for `domain`, compared in constant time. */
export async function verifyKeyedDigest(
	secret: string,
	domain: string,
	value: string | readonly string[],
	stored: string,
): Promise<boolean> {
	return timingSafeEqual(await keyedDigest(secret, domain, value), stored);
}

/** What a one-time code proves, bound into its digest. */
export interface OneTimeCodeBinding {
	/** What the code is for, such as `sign-in` or `phone-enroll`. */
	readonly purpose: string;
	/** Whose code it is: a user ID, or the key the code is filed under. */
	readonly owner: string;
	/** Where it was sent: the phone number or email address. */
	readonly target: string;
	readonly code: string;
}

/**
 * The keyed digest a product stores for an emailed or texted code. Binding purpose, owner and
 * target means a code sent for one purpose, person or number never matches another, even if the
 * digests were swapped between rows. Compare with `timingSafeEqual`, or match the row by digest.
 */
export function oneTimeCodeDigest(secret: string, binding: OneTimeCodeBinding): Promise<string> {
	return keyedDigest(secret, 'one-time-code', [binding.purpose, binding.owner, binding.target, binding.code]);
}

/**
 * yesid.login's format before this package (`keyedDigest` in `src/code-requests.ts`): lowercase hex
 * of HMAC-SHA256 under the secret's UTF-8 bytes, over `domain + ':' + value`. Read existing rows
 * with it; write new ones with `keyedDigest`.
 */
export async function legacyLoginDigest(secret: string, domain: string, value: string): Promise<string> {
	return toHex(await sign(await hmacKey(secretBytes(secret, 1)), utf8(`${domain}:${value}`)));
}

/** Whether `stored` is the yesid.login legacy digest, compared in constant time. */
export async function verifyLegacyLoginDigest(
	secret: string,
	domain: string,
	value: string,
	stored: string,
): Promise<boolean> {
	return timingSafeEqual(await legacyLoginDigest(secret, domain, value), stored);
}

/**
 * The key of a Pauso legacy digest: the secret itself (Pauso's `rootKey`), or with `purpose` its
 * HKDF-SHA256 subkey (Pauso's `keyFor`: empty salt, the purpose as info).
 */
export interface PausoDigestKey {
	readonly secret: string;
	readonly purpose?: string;
}

/**
 * Pauso's format before this package (`keyedDigest` in `auth/lib/codes.ts`): unpadded base64url of
 * HMAC-SHA256 over `domain + '\u0000' + message`. Pauso stores backup codes with an `h1:` prefix in
 * front of it, and joins multi-field messages with `\u0000` itself. Read existing rows with it;
 * write new ones with `keyedDigest`.
 */
export async function legacyPausoDigest(key: PausoDigestKey, domain: string, message: string): Promise<string> {
	const secret = secretBytes(key.secret, 1);
	const cryptoKey =
		key.purpose === undefined ? await hmacKey(secret) : await hkdfKey(secret, new Uint8Array(0), key.purpose);
	return toBase64Url(await sign(cryptoKey, utf8(`${domain}\u0000${message}`)));
}

/** Whether `stored` is the Pauso legacy digest (without any `h1:` prefix), compared in constant time. */
export async function verifyLegacyPausoDigest(
	key: PausoDigestKey,
	domain: string,
	message: string,
	stored: string,
): Promise<boolean> {
	return timingSafeEqual(await legacyPausoDigest(key, domain, message), stored);
}
