/**
 * Log text from an auth library, safe to keep: a rejected `Referer` or `callbackURL` can carry a
 * capability token, and a message can carry an address. The patterns run only over the first 1 024
 * characters, because the text can be request data of any length.
 */

/** Absolute and protocol-relative URLs, with a bounded scheme. */
const URL_PATTERN = /(?:\b[a-z][a-z0-9+.-]{0,31}:)?\/\/\S+/giu;
/**
 * URLs without a scheme, anchored at a token start: a path (`/reset/abc`), a dotted host with a path
 * (`example.com/reset/abc`), or anything with a query (`verify?token=abc`).
 */
const RELATIVE_URL_PATTERN =
	/(?<=^|[\s'"<>(=:,])(?:(?:[^\s/?#'"<>(=:,]+\.[^\s./?#'"<>(=:,]+(?::\d+)?)?\/[^\s'"<>]+|[^\s?'"<>(=:,]+\?[^\s'"<>]+)/gu;
/** Email addresses, anchored at a token start, with a plain or percent-encoded `@`. */
const EMAIL_PATTERN = /(?<=^|[\s@'"<>])[^\s@'"<>]+(?:@|%40)[^\s@'"<>]+\.[^\s@'"<>]+/giu;
const SCAN_CHARS = 1024;
const KEPT_CHARS = 240;

/** The first 240 characters of a log message with every URL and email address masked. */
export function redactAuthLogText(message: string): string {
	let text = message.slice(0, SCAN_CHARS);
	if (message.length > SCAN_CHARS) {
		// The token cut at the scan limit is incomplete, so no pattern can recognize it: drop it.
		let end = text.length;
		while (end > 0 && !/\s/u.test(text[end - 1]!)) end -= 1;
		text = `${text.slice(0, end)}[cut]`;
	}
	return text
		.replace(URL_PATTERN, '[url]')
		.replace(RELATIVE_URL_PATTERN, '[url]')
		.replace(EMAIL_PATTERN, '[email]')
		.slice(0, KEPT_CHARS);
}
