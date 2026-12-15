/** Outbound calls with a hard deadline. Internal: not a package export. */

/** The part of `fetch` this package calls; inject a stub in tests or a bound fetch in a Worker. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const defaultFetch: FetchLike = (input, init) => fetch(input, init);

/**
 * Runs `fetch` and `read` under one deadline. On expiry the request is aborted and the call
 * rejects, even if the fetch implementation ignores the abort signal.
 */
export async function fetchWithin<T>(
	fetchImpl: FetchLike | undefined,
	url: string,
	init: RequestInit,
	timeoutMs: number,
	read: (response: Response) => Promise<T>,
): Promise<T> {
	const controller = new AbortController();
	let timer: ReturnType<typeof setTimeout> | undefined;
	const expired = new Promise<never>((_, reject) => {
		timer = setTimeout(() => {
			controller.abort();
			reject(new Error('Request timed out'));
		}, timeoutMs);
	});
	try {
		const call = (fetchImpl ?? defaultFetch)(url, { ...init, signal: controller.signal });
		return await Promise.race([call.then(read), expired]);
	} finally {
		clearTimeout(timer);
	}
}
