/**
 * Cloudflare Turnstile verification. It fails closed: a missing secret, hostname or token, a
 * refusal, a network error, a timeout, a malformed reply, or a hostname, action or cdata other
 * than the expected one all reject. There is no development bypass; a product that wants one
 * decides that before calling.
 */
import { fetchWithin, type FetchLike } from './request';

export type { FetchLike };

export const TURNSTILE_SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_TOKEN_LENGTH = 2048;
const DEFAULT_TIMEOUT_MS = 5_000;

export interface TurnstileVerification {
	/** The widget's secret key; a missing one refuses every token. */
	readonly secret: string | undefined;
	/** The widget's token, as the form or header carried it. */
	readonly token: string | null | undefined;
	/** The visitor's address (`CF-Connecting-IP`), or null when there is none. */
	readonly remoteIp: string | null;
	/** The hostname siteverify must report: the product's own, so a token solved elsewhere never passes. */
	readonly expectedHostname: string;
	/** When given, the widget's `action` must be exactly this. */
	readonly expectedAction?: string;
	/**
	 * When given, the widget's `cdata` must be exactly this; when not, the token must carry none.
	 * Binds a token to one tenant when several share one hostname.
	 */
	readonly expectedCdata?: string;
	readonly fetch?: FetchLike;
	/** Defaults to 5 000 ms. */
	readonly timeoutMs?: number;
}

/** Whether siteverify accepts the token for this hostname, and action and cdata when given. */
export async function verifyTurnstile(input: TurnstileVerification): Promise<boolean> {
	const secret = input.secret?.trim() ?? '';
	const expectedHostname = input.expectedHostname.trim().toLowerCase();
	const token = input.token?.trim() ?? '';
	if (!secret || !expectedHostname || !token || token.length > MAX_TOKEN_LENGTH) return false;

	const body = new FormData();
	body.set('secret', secret);
	body.set('response', token);
	const remoteIp = input.remoteIp?.trim();
	if (remoteIp) body.set('remoteip', remoteIp);

	try {
		const result = await fetchWithin(
			input.fetch,
			TURNSTILE_SITEVERIFY_URL,
			{ method: 'POST', body },
			input.timeoutMs ?? DEFAULT_TIMEOUT_MS,
			async (response) => (response.ok ? ((await response.json()) as unknown) : undefined),
		);
		if (!result || typeof result !== 'object') return false;
		const { success, hostname, action, cdata } = result as Record<string, unknown>;
		if (success !== true) return false;
		if (typeof hostname !== 'string' || hostname.toLowerCase() !== expectedHostname) return false;
		if (input.expectedAction !== undefined && action !== input.expectedAction) return false;
		if (cdata !== undefined && cdata !== null && typeof cdata !== 'string') return false;
		const actualCdata = cdata ?? '';
		if (input.expectedCdata !== undefined ? actualCdata !== input.expectedCdata : actualCdata !== '') return false;
		return true;
	} catch {
		return false;
	}
}
