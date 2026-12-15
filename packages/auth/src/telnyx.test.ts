import { describe, expect, it, vi } from 'vitest';
import { sendTelnyxSms, TELNYX_MESSAGES_URL, type TelnyxSms } from './telnyx';

function telnyx(status = 200) {
	return vi.fn(async (_input: string, _init?: RequestInit) => new Response('{"data":{}}', { status }));
}

function sms(overrides: Partial<TelnyxSms> = {}): TelnyxSms {
	return { apiKey: ' KEY-secret ', from: ' +15145550100 ', to: '+15145550134', text: 'Your code is 123456', ...overrides };
}

describe('sendTelnyxSms', () => {
	it('posts one JSON message with the bearer key', async () => {
		const fetch = telnyx();
		expect(await sendTelnyxSms(sms({ fetch }))).toEqual({ ok: true });
		expect(fetch).toHaveBeenCalledOnce();
		const [url, init] = fetch.mock.calls[0]!;
		expect(url).toBe(TELNYX_MESSAGES_URL);
		expect(init?.method).toBe('POST');
		expect(init?.headers).toEqual({
			Authorization: 'Bearer KEY-secret',
			'Content-Type': 'application/json',
			Accept: 'application/json',
		});
		expect(JSON.parse(String(init?.body))).toEqual({ from: '+15145550100', to: '+15145550134', text: 'Your code is 123456' });
	});

	it.each([400, 401, 422, 429, 500])('maps HTTP %i to a failure with its status', async (status) => {
		expect(await sendTelnyxSms(sms({ fetch: telnyx(status) }))).toEqual({ ok: false, status });
	});

	it('maps a network error response (status 0) to a failure', async () => {
		expect(await sendTelnyxSms(sms({ fetch: async () => Response.error() }))).toEqual({ ok: false });
	});

	it('releases the response body it does not read', async () => {
		let response: Response | undefined;
		const fetch = async () => (response = new Response(new ReadableStream({ pull() {} }), { status: 200 }));
		expect(await sendTelnyxSms(sms({ fetch }))).toEqual({ ok: true });
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(response?.body?.locked).toBe(false);
		await expect(response!.body!.getReader().closed).resolves.toBeUndefined();
	});

	it('maps a network error and a timeout to a failure without a status', async () => {
		expect(await sendTelnyxSms(sms({ fetch: async () => Promise.reject(new TypeError('offline')) }))).toEqual({ ok: false });
		const hang = () => new Promise<Response>(() => {});
		expect(await sendTelnyxSms(sms({ fetch: hang, timeoutMs: 20 }))).toEqual({ ok: false });
	});

	it.each([
		['no key', { apiKey: ' ' }],
		['an unset key', { apiKey: undefined }],
		['an unset sender', { from: undefined }],
		['no sender', { from: '' }],
		['no recipient', { to: '' }],
		['no text', { text: '' }],
	] as const)('refuses %s without calling Telnyx', async (_case, overrides) => {
		const fetch = telnyx();
		expect(await sendTelnyxSms(sms({ ...overrides, fetch }))).toEqual({ ok: false });
		expect(fetch).not.toHaveBeenCalled();
	});
});
