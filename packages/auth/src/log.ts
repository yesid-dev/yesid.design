/**
 * Log text from an auth library, safe to keep: a rejected `Referer` or `callbackURL` can carry a
 * capability token, and a message can carry an address. Both patterns run in linear time and only
 * over the first 1 024 characters, because the text can be request data of any length.
 */

/** Absolute and protocol-relative URLs, with a bounded scheme. */
const URL_PATTERN = /(?:\b[a-z][a-z0-9+.-]{0,31}:)?\/\/\S+/giu;
/** Email addresses, anchored at a token start. */
const EMAIL_PATTERN = /(?<=^|[\s@'"<>])[^\s@'"<>]+@[^\s@'"<>]+\.[^\s@'"<>]+/gu;
const SCAN_CHARS = 1024;
const KEPT_CHARS = 240;

/** The first 240 characters of a log message with every URL and email address masked. */
export function redactAuthLogText(message: string): string {
	return message.slice(0, SCAN_CHARS).replace(URL_PATTERN, '[url]').replace(EMAIL_PATTERN, '[email]').slice(0, KEPT_CHARS);
}
