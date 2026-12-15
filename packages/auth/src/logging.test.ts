import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as auth from './index';

const METHODS = ['debug', 'error', 'info', 'log', 'trace', 'warn'] as const;

describe('logging', () => {
	beforeEach(() => {
		for (const method of METHODS) vi.spyOn(console, method).mockImplementation(() => {});
	});
	afterEach(() => vi.restoreAllMocks());

	it('writes nothing to the console on success or failure in any area', async () => {
		const offline = async () => Promise.reject(new TypeError('offline'));
		const refused = async () => new Response('nope', { status: 500 });
		const hang = () => new Promise<Response>(() => {});
		const secret = 'logging-secret-not-for-production-0123456789';

		const hash = await auth.hashPassword('secret password value');
		await auth.verifyPassword({ password: 'secret password value', hash });
		await auth.verifyPassword({ password: 'wrong', hash: 'pbkdf2-sha256$broken' });
		for (const fetch of [offline, refused, hang]) {
			await auth.checkPasswordBreach('secret password value', { fetch, timeoutMs: 10 });
			await auth.verifyTurnstile({ secret, token: 't', remoteIp: '203.0.113.7', expectedHostname: 'x.test', fetch, timeoutMs: 10 });
			await auth.sendTelnyxSms({ apiKey: secret, from: '+15145550100', to: '+15145550134', text: 'code 123456', fetch, timeoutMs: 10 });
		}
		await auth.keyedDigest(secret, 'otp', ['+15145550134', '123456']);
		await auth.legacyLoginDigest(secret, 'otp', '+15145550134');
		await auth.legacyPausoDigest({ secret, purpose: 'sms-code' }, 'otp', '+15145550134');
		const totp = auth.newTotpSecret();
		await auth.matchStep(totp, '123456', null);
		await expect(auth.matchStep('bad', '123456', null)).rejects.toThrow();
		auth.normalizePhone('+1 514 555 0134');
		auth.normalizeRecoveryCode('nope');

		for (const method of METHODS) expect(console[method]).not.toHaveBeenCalled();
	});
});
