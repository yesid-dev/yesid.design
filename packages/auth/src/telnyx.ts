/**
 * Sends one SMS through Telnyx. Nothing is logged here: not the number, the text, the key or the
 * reply. The product logs the returned status if it wants to.
 */
import { fetchWithin, type FetchLike } from './request';

export type { FetchLike };

export const TELNYX_MESSAGES_URL = 'https://api.telnyx.com/v2/messages';
const DEFAULT_TIMEOUT_MS = 10_000;

export interface TelnyxSms {
	/** A missing key or sender sends nothing and returns `{ ok: false }`. */
	readonly apiKey: string | undefined;
	/** The sending number or profile, as Telnyx knows it. */
	readonly from: string | undefined;
	/** The recipient in E.164. */
	readonly to: string;
	readonly text: string;
	readonly fetch?: FetchLike;
	/** Defaults to 10 000 ms. */
	readonly timeoutMs?: number;
}

/** `ok: false` carries the HTTP status when Telnyx answered, and none for a missing setting, network error or timeout. */
export type TelnyxResult = { readonly ok: true } | { readonly ok: false; readonly status?: number };

export async function sendTelnyxSms(input: TelnyxSms): Promise<TelnyxResult> {
	const apiKey = input.apiKey?.trim() ?? '';
	const from = input.from?.trim() ?? '';
	if (!apiKey || !from || !input.to || !input.text) return { ok: false };
	try {
		return await fetchWithin(
			input.fetch,
			TELNYX_MESSAGES_URL,
			{
				method: 'POST',
				headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
				body: JSON.stringify({ from, to: input.to, text: input.text }),
			},
			input.timeoutMs ?? DEFAULT_TIMEOUT_MS,
			async (response): Promise<TelnyxResult> =>
				response.ok ? { ok: true } : response.status > 0 ? { ok: false, status: response.status } : { ok: false },
		);
	} catch {
		return { ok: false };
	}
}
