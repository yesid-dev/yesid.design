import { describe, expect, it } from 'vitest';
import { redactAuthLogText } from './log';

describe('redactAuthLogText', () => {
	it.each([
		['Invalid callbackURL: https://evil.example/cb?token=abc', 'Invalid callbackURL: [url]'],
		['Referer //evil.example/path?t=1 rejected', 'Referer [url] rejected'],
		['origin chrome-extension://abcdef/x not trusted', 'origin [url] not trusted'],
		['User ada@example.com not found', 'User [email] not found'],
		['"ada.lovelace+tag@mail.example.co" signed in', '"[email]" signed in'],
		['<ada@example.com>', '<[email]>'],
		['Invalid callbackURL: /verify?token=abc~1', 'Invalid callbackURL: [url]'],
		['Invalid callbackURL:/reset/abc', 'Invalid callbackURL:[url]'],
		['callbackURL=/verify?token=abc rejected', 'callbackURL=[url] rejected'],
		['Invalid callbackURL: ?token=abc', 'Invalid callbackURL: [url]'],
		['callbackURL=?token=abc', 'callbackURL=[url]'],
		['Invalid callbackURL: ./reset/abc, ../reset/abc.', 'Invalid callbackURL: [url], [url].'],
		['"/reset/abc" [/reset/abc] {/reset/abc} (/reset/abc) `/reset/abc`', '"[url]" [[url]] {[url]} ([url]) `[url]`'],
		['Invalid origin: evil.example/cb?token=abc', 'Invalid origin: [url]'],
		['Invalid origin: localhost:5173/reset/abc or 127.0.0.1/reset/abc', 'Invalid origin: [url] or [url]'],
		['verify?token=abc', '[url]'],
		['User ada%40example.com not found', 'User [email] not found'],
	])('redacts %j', (message, redacted) => {
		expect(redactAuthLogText(message)).toBe(redacted);
	});

	it.each([
		'No secrets here',
		'Expected text/html and/or a retry, right?',
		'Cannot read properties of undefined (reading user?.email)',
		'Failed (token expired?) in handler',
		'What?! Account locked for 1.5/2 hours',
		'100% of 3/4 requests failed: TypeError',
	])('keeps ordinary text: %j', (message) => {
		expect(redactAuthLogText(message)).toBe(message);
	});

	it('drops an address cut at the scan limit after a long URL', () => {
		const message = `Invalid callbackURL: https://evil.example/${'a'.repeat(972)} ada@example.com`;
		const redacted = redactAuthLogText(message);
		expect(redacted).toBe('Invalid callbackURL: [url] [cut]');
		expect(redacted).not.toContain('ada');
	});

	it('keeps at most 240 characters', () => {
		expect(redactAuthLogText('word '.repeat(1000))).toBe('word '.repeat(48));
		expect(redactAuthLogText('a'.repeat(5000))).toBe('[cut]');
	});

	it('stays fast on a long hostile message', () => {
		const hostile = `callbackURL ${'https://'.repeat(20_000)} ${'a@'.repeat(50_000)}${'.'.repeat(50_000)}`;
		const started = performance.now();
		const redacted = redactAuthLogText(hostile);
		expect(performance.now() - started).toBeLessThan(50);
		expect(redacted).not.toContain('https://');
	});

	it.each(['%40', '?', '/', '.', 'a.', ':', '=/', '(', '1.'])('stays fast on repeated %j', (part) => {
		const started = performance.now();
		for (let run = 0; run < 20; run += 1) redactAuthLogText(`x ${part.repeat(500)}`);
		expect(performance.now() - started).toBeLessThan(200);
	});
});
