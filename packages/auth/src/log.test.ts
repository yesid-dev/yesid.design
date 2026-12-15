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
		['No secrets here', 'No secrets here'],
	])('redacts %j', (message, redacted) => {
		expect(redactAuthLogText(message)).toBe(redacted);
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
});
