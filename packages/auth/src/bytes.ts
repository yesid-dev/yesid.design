/** Byte plumbing shared by the areas. Internal: not a package export. */

const encoder = new TextEncoder();

export function utf8(text: string): Uint8Array<ArrayBuffer> {
	return encoder.encode(text);
}

export function toBase64(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary);
}

/** Padded base64 of exactly `length` bytes, in its one canonical spelling, or undefined. */
export function fromBase64(text: string, length: number): Uint8Array<ArrayBuffer> | undefined {
	if (!/^[A-Za-z0-9+/]*={0,2}$/u.test(text)) return undefined;
	let binary: string;
	try {
		binary = atob(text);
	} catch {
		return undefined;
	}
	if (binary.length !== length) return undefined;
	const bytes = new Uint8Array(length);
	for (let index = 0; index < length; index += 1) bytes[index] = binary.charCodeAt(index);
	return toBase64(bytes) === text ? bytes : undefined;
}

/** Unpadded base64url (RFC 4648 section 5). */
export function toBase64Url(bytes: Uint8Array): string {
	return toBase64(bytes).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** Lowercase hex. */
export function toHex(bytes: Uint8Array): string {
	let out = '';
	for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
	return out;
}

/**
 * Constant-time equality. Every byte is compared whatever the content, so timing shows at most
 * the lengths; digests, hashes and codes compared here have public, fixed lengths. Strings are
 * compared as their UTF-8 bytes.
 */
export function timingSafeEqual(a: Uint8Array | string, b: Uint8Array | string): boolean {
	const left = typeof a === 'string' ? utf8(a) : a;
	const right = typeof b === 'string' ? utf8(b) : b;
	if (left.length !== right.length) return false;
	let difference = 0;
	for (let index = 0; index < left.length; index += 1) difference |= left[index]! ^ right[index]!;
	return difference === 0;
}

/** Uniform characters from `alphabet` (at most 256 long), by rejection sampling of CSPRNG bytes. */
export function randomFrom(alphabet: string, length: number): string {
	const limit = 256 - (256 % alphabet.length);
	let out = '';
	while (out.length < length) {
		for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
			if (byte < limit && out.length < length) out += alphabet[byte % alphabet.length];
		}
	}
	return out;
}
