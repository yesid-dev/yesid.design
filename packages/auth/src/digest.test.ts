import { createHmac, hkdfSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
	keyedDigest,
	legacyLoginDigest,
	legacyPausoDigest,
	oneTimeCodeDigest,
	timingSafeEqual,
	verifyKeyedDigest,
	verifyLegacyLoginDigest,
	verifyLegacyPausoDigest,
} from './digest';

const SECRET = 'test-secret-not-for-production-32b';
/** The secret the legacy vectors were computed with, by each product's own code. */
const LEGACY_SECRET = 'test-secret-not-for-production';

describe('current keyed digest (kd1)', () => {
	it('keeps its stored format', async () => {
		expect(await keyedDigest(SECRET, 'recovery-code', 'k7m2p-x9qrt')).toBe('kd1:XLb3cBq7FDG3uRSbNwpFFubY7eIm4Tv5fhNKpfl5xBA');
		expect(await keyedDigest(SECRET, 'sms-otp:sign-in', ['user-1', '+15145550134', '123456'])).toBe(
			'kd1:DkFOeD12qGpavvFiFLTih70zl9kVkpX3Ukf_KkHTeOM',
		);
	});

	it('is HMAC-SHA256 under an HKDF-SHA256 key per domain over length-prefixed parts', async () => {
		const key = Buffer.from(hkdfSync('sha256', SECRET, 'yesid.auth keyed digest v1', 'otp', 32));
		const parts = ['user:1', 'é'].map((part) => Buffer.from(part, 'utf8'));
		const message = Buffer.concat(parts.flatMap((part) => [Buffer.from([0, 0, 0, part.length]), part]));
		expect(await keyedDigest(SECRET, 'otp', ['user:1', 'é'])).toBe(
			`kd1:${createHmac('sha256', key).update(message).digest('base64url')}`,
		);
	});

	it('separates domains and fields', async () => {
		const digests = await Promise.all([
			keyedDigest(SECRET, 'a', 'b:c'),
			keyedDigest(SECRET, 'a:b', 'c'),
			keyedDigest(SECRET, 'a', ['b', 'c']),
			keyedDigest(SECRET, 'a', ['b:c']),
			keyedDigest(SECRET, 'a', ['bc', '']),
			keyedDigest(`${SECRET}x`, 'a', 'b:c'),
		]);
		expect(new Set(digests).size).toBe(digests.length - 1);
		// One string and a list of that one string are the same value.
		expect(digests[0]).toBe(digests[3]);
	});

	it('verifies in constant time and refuses any other value, domain or digest', async () => {
		const stored = await keyedDigest(SECRET, 'recovery-code', 'k7m2p-x9qrt');
		expect(await verifyKeyedDigest(SECRET, 'recovery-code', 'k7m2p-x9qrt', stored)).toBe(true);
		expect(await verifyKeyedDigest(SECRET, 'recovery-code', 'k7m2p-x9qrv', stored)).toBe(false);
		expect(await verifyKeyedDigest(SECRET, 'backup-code', 'k7m2p-x9qrt', stored)).toBe(false);
		expect(await verifyKeyedDigest(SECRET, 'recovery-code', 'k7m2p-x9qrt', stored.slice(0, -1))).toBe(false);
		expect(await verifyKeyedDigest(SECRET, 'recovery-code', 'k7m2p-x9qrt', '')).toBe(false);
	});

	it('refuses a short secret and an unsafe domain', async () => {
		await expect(keyedDigest('', 'otp', 'x')).rejects.toThrow(RangeError);
		await expect(keyedDigest('x'.repeat(31), 'otp', 'x')).rejects.toThrow(RangeError);
		for (const domain of ['', 'OTP', 'otp code', '-otp', 'o'.repeat(65), 'otp\u0000']) {
			await expect(keyedDigest(SECRET, domain, 'x')).rejects.toThrow(RangeError);
		}
	});
});

describe('oneTimeCodeDigest', () => {
	const binding = { purpose: 'sign-in', owner: 'user-1', target: '+15145550134', code: '123456' };

	it('is the current keyed digest of purpose, owner, target and code', async () => {
		expect(await oneTimeCodeDigest(SECRET, binding)).toBe(
			await keyedDigest(SECRET, 'one-time-code', ['sign-in', 'user-1', '+15145550134', '123456']),
		);
	});

	it.each([
		['purpose', { purpose: 'phone-enroll' }],
		['owner', { owner: 'user-2' }],
		['target', { target: '+15145550135' }],
		['code', { code: '123457' }],
		['field boundary', { owner: 'user-1+15145550134', target: '' }],
	])('changes with the %s', async (_field, change) => {
		expect(await oneTimeCodeDigest(SECRET, { ...binding, ...change })).not.toBe(await oneTimeCodeDigest(SECRET, binding));
	});
});

describe('yesid.login legacy digest', () => {
	// Computed with yesid.login `src/code-requests.ts` keyedDigest at feat/auth-sms 5873330.
	it.each([
		['recovery-code', 'k7m2p-x9qrt', 'ac52a2e037c7d733787c46fd9a46e3b5f533741435ddfb48d7f46e86b02dad89'],
		['sms-otp-sign-in', 'user-1:+15145550134:123456', '915b147108db6509f19b01e225357875687797bad67c9485df1e15bd1e1a4bd8'],
	])('reproduces the stored %s digest', async (domain, value, stored) => {
		expect(await legacyLoginDigest(LEGACY_SECRET, domain, value)).toBe(stored);
		expect(await verifyLegacyLoginDigest(LEGACY_SECRET, domain, value, stored)).toBe(true);
		expect(await verifyLegacyLoginDigest(LEGACY_SECRET, domain, `${value}x`, stored)).toBe(false);
		expect(await verifyLegacyLoginDigest(LEGACY_SECRET, domain, value, stored.toUpperCase())).toBe(false);
	});
});

describe('Pauso legacy digest', () => {
	// Computed with Pauso `auth/lib/codes.ts` at main b9c898b.
	it('reproduces a stored backup-code digest under the root key, after its h1: prefix', async () => {
		const stored = 'h1:Ni0HeRqvsfYmKqvJ5peU0haVx1ypebEagHSQkB90OsM';
		expect(`h1:${await legacyPausoDigest({ secret: LEGACY_SECRET }, 'backup-code', 'k7m2p-x9qrt')}`).toBe(stored);
		expect(await verifyLegacyPausoDigest({ secret: LEGACY_SECRET }, 'backup-code', 'k7m2p-x9qrt', stored.slice(3))).toBe(true);
		expect(await verifyLegacyPausoDigest({ secret: LEGACY_SECRET }, 'backup-code', 'k7m2p-x9qrv', stored.slice(3))).toBe(false);
	});

	it('reproduces a stored SMS code digest under the sms-code purpose key', async () => {
		const stored = '7M2nJDtnbVHL-Ayg94_Imb4SVVZhzQXx-bRYsJ54aR8';
		const message = ['sign_in', 'user-1', '+15145550134', '123456'].join('\u0000');
		const key = { secret: LEGACY_SECRET, purpose: 'sms-code' };
		expect(await legacyPausoDigest(key, 'sms-otp', message)).toBe(stored);
		expect(await verifyLegacyPausoDigest(key, 'sms-otp', message, stored)).toBe(true);
		expect(await verifyLegacyPausoDigest({ secret: LEGACY_SECRET }, 'sms-otp', message, stored)).toBe(false);
		expect(await verifyLegacyPausoDigest({ ...key, purpose: 'step-up-code' }, 'sms-otp', message, stored)).toBe(false);
	});

	it('refuses an empty secret', async () => {
		await expect(legacyPausoDigest({ secret: '' }, 'backup-code', 'x')).rejects.toThrow(RangeError);
		await expect(legacyLoginDigest('', 'recovery-code', 'x')).rejects.toThrow(RangeError);
	});
});

describe('timingSafeEqual', () => {
	it('compares bytes and strings by content and length', () => {
		expect(timingSafeEqual('abc', 'abc')).toBe(true);
		expect(timingSafeEqual('abc', 'abd')).toBe(false);
		expect(timingSafeEqual('abc', 'abcd')).toBe(false);
		expect(timingSafeEqual('', '')).toBe(true);
		expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
		expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
		expect(timingSafeEqual('é', new Uint8Array([0xc3, 0xa9]))).toBe(true);
	});
});
