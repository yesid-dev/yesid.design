import { describe, expect, it, vi } from 'vitest';
import { TURNSTILE_SITEVERIFY_URL, verifyTurnstile, type TurnstileVerification } from './turnstile';

function siteverify(reply: unknown, status = 200) {
	return vi.fn(async (_input: string, _init?: RequestInit) => Response.json(reply, { status }));
}

const passed = { success: true, hostname: 'login.yesid.dev', action: 'sign-in', 'error-codes': [] };

function input(overrides: Partial<TurnstileVerification> = {}): TurnstileVerification {
	return {
		secret: 'turnstile-secret',
		token: 'widget-token',
		remoteIp: '203.0.113.7',
		expectedHostname: 'login.yesid.dev',
		fetch: siteverify(passed),
		...overrides,
	};
}

describe('verifyTurnstile', () => {
	it('posts the secret, token and address once and accepts a matching success', async () => {
		const fetch = siteverify(passed);
		expect(await verifyTurnstile(input({ fetch, expectedAction: 'sign-in' }))).toBe(true);
		expect(fetch).toHaveBeenCalledOnce();
		const [url, init] = fetch.mock.calls[0]!;
		expect(url).toBe(TURNSTILE_SITEVERIFY_URL);
		expect(init?.method).toBe('POST');
		const body = init?.body as FormData;
		expect(Object.fromEntries(body)).toEqual({ secret: 'turnstile-secret', response: 'widget-token', remoteip: '203.0.113.7' });
	});

	it('omits a missing address and trims what it sends', async () => {
		const fetch = siteverify(passed);
		expect(await verifyTurnstile(input({ fetch, remoteIp: null, token: '  widget-token \n' }))).toBe(true);
		expect(Object.fromEntries(fetch.mock.calls[0]![1]?.body as FormData)).toEqual({ secret: 'turnstile-secret', response: 'widget-token' });
	});

	it('compares hostnames without case', async () => {
		expect(await verifyTurnstile(input({ expectedHostname: 'Login.Yesid.Dev', fetch: siteverify({ ...passed, hostname: 'LOGIN.yesid.dev' }) }))).toBe(true);
	});

	it.each([
		['a failure', { success: false, 'error-codes': ['invalid-input-response'] }],
		['a truthy non-boolean success', { ...passed, success: 'true' }],
		['another hostname', { ...passed, hostname: 'evil.example' }],
		['a subdomain of the hostname', { ...passed, hostname: 'x.login.yesid.dev' }],
		['a missing hostname', { success: true }],
		['a non-string cdata', { ...passed, cdata: 12345 }],
		['an object cdata', { ...passed, cdata: {} }],
		['a non-object reply', 'ok'],
		['a null reply', null],
	])('refuses %s', async (_case, reply) => {
		expect(await verifyTurnstile(input({ fetch: siteverify(reply) }))).toBe(false);
	});

	it('refuses a wrong or missing action when one is expected', async () => {
		expect(await verifyTurnstile(input({ expectedAction: 'sign-up' }))).toBe(false);
		expect(await verifyTurnstile(input({ expectedAction: 'sign-in', fetch: siteverify({ ...passed, action: undefined }) }))).toBe(false);
	});

	it('binds cdata exactly, and refuses cdata nobody expected', async () => {
		const tenant = siteverify({ ...passed, cdata: 'tenant-1' });
		expect(await verifyTurnstile(input({ fetch: tenant, expectedCdata: 'tenant-1' }))).toBe(true);
		expect(await verifyTurnstile(input({ fetch: tenant, expectedCdata: 'tenant-2' }))).toBe(false);
		expect(await verifyTurnstile(input({ fetch: tenant }))).toBe(false);
		expect(await verifyTurnstile(input({ expectedCdata: 'tenant-1' }))).toBe(false);
	});

	it('refuses an HTTP error, a network error, a malformed body and a timeout', async () => {
		expect(await verifyTurnstile(input({ fetch: siteverify(passed, 500) }))).toBe(false);
		expect(await verifyTurnstile(input({ fetch: async () => Promise.reject(new TypeError('offline')) }))).toBe(false);
		expect(await verifyTurnstile(input({ fetch: async () => new Response('{"success":tru') }))).toBe(false);
		const hang = () => new Promise<Response>(() => {});
		expect(await verifyTurnstile(input({ fetch: hang, timeoutMs: 20 }))).toBe(false);
	});

	it.each([
		['no token', { token: null }],
		['an empty token', { token: '   ' }],
		['an oversized token', { token: 'x'.repeat(2049) }],
		['no secret', { secret: ' ' }],
		['an unset secret', { secret: undefined }],
		['no expected hostname', { expectedHostname: '' }],
	] as const)('refuses %s without calling siteverify', async (_case, overrides) => {
		const fetch = siteverify(passed);
		expect(await verifyTurnstile(input({ ...overrides, fetch }))).toBe(false);
		expect(fetch).not.toHaveBeenCalled();
	});
});
