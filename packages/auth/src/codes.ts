/**
 * Codes a person types: recovery codes for a lost authenticator, and one-time numeric codes sent
 * by email or SMS. Products store only a keyed digest of either (`@yesid/auth/digest`).
 */
import { randomFrom } from './bytes';

/** Lowercase letters and digits without look-alikes (no 0/o, 1/l/i). 31^10 is about 2^49.5. */
const RECOVERY_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const RECOVERY_CODE = /^[abcdefghjkmnpqrstuvwxyz23456789]{10}$/u;
const RECOVERY_COUNT = 10;
const MAX_TYPED_LENGTH = 64;

/** Ten new recovery codes such as `k7m2p-x9qrt`, shown to the person once. */
export function newRecoveryCodes(): string[] {
	return Array.from({ length: RECOVERY_COUNT }, () => {
		const raw = randomFrom(RECOVERY_ALPHABET, 10);
		return `${raw.slice(0, 5)}-${raw.slice(5)}`;
	});
}

/**
 * The canonical `xxxxx-xxxxx` form of a typed recovery code: case, spaces and dashes are
 * forgiven, and anything else is not a recovery code. Digest the canonical form.
 */
export function normalizeRecoveryCode(input: string): string | undefined {
	if (input.length > MAX_TYPED_LENGTH) return undefined;
	const raw = input.toLowerCase().replace(/[\s-]/gu, '');
	return RECOVERY_CODE.test(raw) ? `${raw.slice(0, 5)}-${raw.slice(5)}` : undefined;
}

/** A uniform six-digit code from the CSPRNG, leading zeros kept. */
export function newNumericCode(): string {
	return randomFrom('0123456789', 6);
}
