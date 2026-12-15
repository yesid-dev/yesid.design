/**
 * Authenticator-app codes (RFC 6238): six digits, 30-second steps, HMAC-SHA1, which every app
 * supports. The product stores the secret encrypted and remembers the last step it accepted, so a
 * code works once.
 */
import { timingSafeEqual } from './bytes';

const PERIOD_SECONDS = 30;
const DIGITS = 6;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** RFC 4226 requires a shared secret of at least 128 bits. */
const MIN_SECRET_BYTES = 16;
/** Far above any real secret; bounds the work spent on a stored or typed value. */
const MAX_SECRET_LENGTH = 256;

/** The 30-second step that `now` (milliseconds since the epoch) falls in. */
export function totpStep(now: number = Date.now()): number {
	return Math.floor(now / 1000 / PERIOD_SECONDS);
}

/** A new 160-bit secret in unpadded base32, as authenticator apps expect it. */
export function newTotpSecret(): string {
	let bits = 0;
	let value = 0;
	let out = '';
	for (const byte of crypto.getRandomValues(new Uint8Array(20))) {
		value = ((value << 8) | byte) & 0xfff;
		bits += 8;
		while (bits >= 5) {
			out += BASE32[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	return out;
}

/** Uppercase base32 without trailing `=` padding; throws on an oversized value. */
function canonicalSecret(secret: string): string {
	if (secret.length > MAX_SECRET_LENGTH) throw new RangeError('A TOTP secret is too long');
	let end = secret.length;
	while (end > 0 && secret[end - 1] === '=') end -= 1;
	return secret.slice(0, end).toUpperCase();
}

/** Decodes a base32 secret (case and trailing `=` forgiven); throws on anything else. */
function decodeSecret(secret: string): Uint8Array<ArrayBuffer> {
	const bytes: number[] = [];
	let bits = 0;
	let value = 0;
	for (const character of canonicalSecret(secret)) {
		const index = BASE32.indexOf(character);
		if (index < 0) throw new RangeError('A TOTP secret must be base32');
		value = ((value << 5) | index) & 0xfff;
		bits += 5;
		if (bits >= 8) {
			bytes.push((value >>> (bits - 8)) & 255);
			bits -= 8;
		}
	}
	if (bytes.length < MIN_SECRET_BYTES) throw new RangeError('A TOTP secret must hold at least 128 bits');
	return new Uint8Array(bytes);
}

function importSecret(secret: string): Promise<CryptoKey> {
	return crypto.subtle.importKey('raw', decodeSecret(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
}

async function hotp(key: CryptoKey, counter: number): Promise<string> {
	const message = new ArrayBuffer(8);
	new DataView(message).setBigUint64(0, BigInt(counter));
	const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, message));
	const offset = mac[19]! & 15;
	const binary =
		((mac[offset]! & 127) << 24) | (mac[offset + 1]! << 16) | (mac[offset + 2]! << 8) | mac[offset + 3]!;
	return String(binary % 10 ** DIGITS).padStart(DIGITS, '0');
}

function assertStep(step: number): void {
	if (!Number.isSafeInteger(step) || step < 0) throw new RangeError('A TOTP step must be a non-negative integer');
}

/** The code for one step: enrollment previews and tests use it. */
export async function totpCode(secret: string, step: number): Promise<string> {
	assertStep(step);
	return hotp(await importSecret(secret), step);
}

/**
 * The step `code` belongs to, allowing one step of clock drift either side, and only if that step
 * is later than `lastStep` (the last one accepted, or null before the first). Every candidate is
 * computed and compared in full, so timing does not tell which step matched. The product stores
 * the returned step as its new `lastStep` in the same write that accepts the code.
 */
export async function matchStep(
	secret: string,
	code: string,
	lastStep: number | null,
	now: number = Date.now(),
): Promise<number | undefined> {
	const key = await importSecret(secret);
	if (!/^\d{6}$/u.test(code)) return undefined;
	const step = totpStep(now);
	assertStep(step - 1);
	let matched: number | undefined;
	for (const candidate of [step - 1, step, step + 1]) {
		const equal = timingSafeEqual(await hotp(key, candidate), code);
		if (equal && (lastStep === null || candidate > lastStep)) matched = candidate;
	}
	return matched;
}

export interface OtpauthUriInput {
	/** The product name the app shows above the account, such as `yesid.dev`. */
	readonly issuer: string;
	/** The account label, usually the person's email address. */
	readonly account: string;
	readonly secret: string;
}

/** What the enrollment QR code holds. */
export function otpauthUri({ issuer, account, secret }: OtpauthUriInput): string {
	decodeSecret(secret);
	// The Key URI format expects uppercase, unpadded base32.
	const canonical = canonicalSecret(secret);
	const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
	return `otpauth://totp/${label}?secret=${canonical}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${DIGITS}&period=${PERIOD_SECONDS}`;
}
