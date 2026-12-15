import { describe, expect, it } from 'vitest';
import { newNumericCode, newRecoveryCodes, normalizeRecoveryCode } from './codes';

describe('recovery codes', () => {
	it('makes ten distinct xxxxx-xxxxx codes without look-alike characters', () => {
		const codes = newRecoveryCodes();
		expect(codes).toHaveLength(10);
		expect(new Set(codes).size).toBe(10);
		for (const code of codes) {
			expect(code).toMatch(/^[a-hj-km-np-z2-9]{5}-[a-hj-km-np-z2-9]{5}$/u);
			expect(normalizeRecoveryCode(code)).toBe(code);
		}
	});

	it('draws every alphabet character', () => {
		const seen = new Set(Array.from({ length: 40 }, newRecoveryCodes).flat().join('').replaceAll('-', ''));
		expect([...seen].sort().join('')).toBe('23456789abcdefghjkmnpqrstuvwxyz');
	});

	it.each([
		['k7m2p-x9qrt', 'k7m2p-x9qrt'],
		['K7M2P-X9QRT', 'k7m2p-x9qrt'],
		[' k7m2p x9qrt ', 'k7m2p-x9qrt'],
		['k7m2px9qrt', 'k7m2p-x9qrt'],
		['k7-m2p-x9-qrt', 'k7m2p-x9qrt'],
		['k7m2p\tx9qrt', 'k7m2p-x9qrt'],
	])('forgives case, spaces and dashes in %j', (input, expected) => {
		expect(normalizeRecoveryCode(input)).toBe(expected);
	});

	it.each(['', 'k7m2p-x9qr', 'k7m2p-x9qrtt', 'k7m2p-x9qr0', 'k7m2p-x9qr1', 'k7m2p-x9qrl', 'k7m2p-x9qro', 'k7m2p_x9qrt', 'k7m2p-x9qr!', `${'k'.repeat(5)}${' '.repeat(60)}x9qrt`])(
		'refuses %j',
		(input) => {
			expect(normalizeRecoveryCode(input)).toBeUndefined();
		},
	);
});

describe('numeric codes', () => {
	it('makes six-digit codes over every digit, leading zeros kept', () => {
		const codes = Array.from({ length: 2000 }, newNumericCode);
		for (const code of codes) expect(code).toMatch(/^\d{6}$/u);
		const firstDigits = new Set(codes.map((code) => code[0]));
		expect(firstDigits.size).toBe(10);
		expect(firstDigits.has('0')).toBe(true);
	});
});
