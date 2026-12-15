import { describe, expect, it } from 'vitest';
import { matchStep, newTotpSecret, otpauthUri, totpCode, totpStep } from './totp';

/** RFC 4648 base32, unpadded: enough to spell the RFC seed below. */
function base32(bytes: Uint8Array): string {
	let bits = '';
	for (const byte of bytes) bits += byte.toString(2).padStart(8, '0');
	return (bits.match(/.{1,5}/gu) ?? []).map((chunk) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[parseInt(chunk.padEnd(5, '0'), 2)]).join('');
}

/** RFC 6238 appendix B: the public SHA-1 test seed "12345678901234567890", in base32. */
const RFC_SECRET = base32(new TextEncoder().encode('12345678901234567890'));

describe('totp', () => {
	it.each([
		[59, '287082'],
		[1_111_111_109, '081804'],
		[1_111_111_111, '050471'],
		[1_234_567_890, '005924'],
		[2_000_000_000, '279037'],
		[20_000_000_000, '353130'],
	])('matches the RFC 6238 SHA-1 vector at %i s (last six digits)', async (seconds, code) => {
		expect(await totpCode(RFC_SECRET, totpStep(seconds * 1000))).toBe(code);
		expect(await totpCode(RFC_SECRET.toLowerCase(), totpStep(seconds * 1000))).toBe(code);
	});

	it('makes 160-bit base32 secrets that round-trip through a code', async () => {
		const secrets = new Set(Array.from({ length: 20 }, newTotpSecret));
		expect(secrets.size).toBe(20);
		for (const secret of secrets) {
			expect(secret).toMatch(/^[A-Z2-7]{32}$/u);
			const now = 1_700_000_000_000;
			expect(await matchStep(secret, await totpCode(secret, totpStep(now)), null, now)).toBe(totpStep(now));
		}
	});

	it('accepts one step of drift either side and nothing further', async () => {
		const now = 1_234_567_890_000;
		const step = totpStep(now);
		for (const offset of [-1, 0, 1]) {
			expect(await matchStep(RFC_SECRET, await totpCode(RFC_SECRET, step + offset), null, now)).toBe(step + offset);
		}
		for (const offset of [-2, 2]) {
			expect(await matchStep(RFC_SECRET, await totpCode(RFC_SECRET, step + offset), null, now)).toBeUndefined();
		}
	});

	it('refuses a replay: only a step later than the last accepted one matches', async () => {
		const now = 1_234_567_890_000;
		const step = totpStep(now);
		const code = await totpCode(RFC_SECRET, step);
		expect(await matchStep(RFC_SECRET, code, step - 1, now)).toBe(step);
		expect(await matchStep(RFC_SECRET, code, step, now)).toBeUndefined();
		expect(await matchStep(RFC_SECRET, code, step + 1, now)).toBeUndefined();
		// A code from the previous step stays usable only while that step is unspent.
		const previous = await totpCode(RFC_SECRET, step - 1);
		expect(await matchStep(RFC_SECRET, previous, step - 2, now)).toBe(step - 1);
		expect(await matchStep(RFC_SECRET, previous, step - 1, now)).toBeUndefined();
	});

	it.each(['', '28708', '2870822', '28708a', ' 287082', '２８７０８２'])('refuses the malformed code %j', async (code) => {
		expect(await matchStep(RFC_SECRET, code, null, 59_000)).toBeUndefined();
	});

	it('refuses a wrong code', async () => {
		expect(await matchStep(RFC_SECRET, '000000', null, 59_000)).toBeUndefined();
	});

	it.each(['', 'GEZDGNBV', 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJ1', 'not base32!', `${'='.repeat(50_000)}A`, 'A'.repeat(257)])(
		'throws on the unusable secret %j rather than verifying against it',
		async (secret) => {
			await expect(matchStep(secret, '287082', null, 59_000)).rejects.toThrow(RangeError);
		},
	);

	it('writes the otpauth URI yesid.login writes today', () => {
		expect(otpauthUri({ issuer: 'yesid.dev', account: 'ada@example.com', secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP' })).toBe(
			'otpauth://totp/yesid.dev:ada%40example.com?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=yesid.dev&algorithm=SHA1&digits=6&period=30',
		);
		expect(otpauthUri({ issuer: 'yesid.dev', account: 'a', secret: `${RFC_SECRET.toLowerCase()}====` })).toContain(
			`?secret=${RFC_SECRET}&`,
		);
		expect(otpauthUri({ issuer: 'Pauso Studio', account: 'a:b', secret: RFC_SECRET })).toBe(
			`otpauth://totp/Pauso%20Studio:a%3Ab?secret=${RFC_SECRET}&issuer=Pauso%20Studio&algorithm=SHA1&digits=6&period=30`,
		);
	});
});
