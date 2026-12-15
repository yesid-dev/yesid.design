import { describe, expect, it } from 'vitest';
import { maskPhone, normalizePhone } from './phone';

describe('normalizePhone', () => {
	it.each([
		['5145550134', '+15145550134'],
		['514 555 0134', '+15145550134'],
		['(514) 555-0134', '+15145550134'],
		['514.555.0134', '+15145550134'],
		['1 514 555 0134', '+15145550134'],
		['15145550134', '+15145550134'],
		['+1 514 555 0134', '+15145550134'],
		['+1 (212) 555-0198', '+12125550198'],
		['  +15145550134  ', '+15145550134'],
	])('reads %j as %s', (input, expected) => {
		expect(normalizePhone(input)).toBe(expected);
	});

	it.each([
		['an empty string', ''],
		['a short number', '514555013'],
		['a long number', '514555013412'],
		['eleven digits not starting with 1', '25145550134'],
		['another country code', '+33 1 23 45 67 89'],
		['+1 with ten digits', '+5145550134'],
		['an area code starting with 0', '0145550134'],
		['an area code starting with 1', '1145550134'],
		['an exchange starting with 0', '5140550134'],
		['an exchange starting with 1', '5141550134'],
		['letters', '514-555-CALL'],
		['an extension', '514 555 0134 x12'],
		['a second plus', '++15145550134'],
		['a plus inside', '1+5145550134'],
		['an oversized input', `514${' '.repeat(30)}5550134`],
	])('refuses %s', (_case, input) => {
		expect(normalizePhone(input)).toBeUndefined();
	});

	it.each([null, undefined, 5145550134, {}, ['5145550134']])('refuses the non-string %j', (input) => {
		expect(normalizePhone(input)).toBeUndefined();
	});
});

describe('the SMS policy inside normalizePhone', () => {
	it.each(['+15145550134', '+14165550198', '+12125550198', '+12025550123', '+19075550111', '+18085550111', '+17805550111'])(
		'keeps the Canadian or US number %s',
		(phone) => {
			expect(normalizePhone(phone)).toBe(phone);
		},
	);

	it.each([
		['toll-free 800', '1 (800) 555-0134'],
		['toll-free 833', '+1 833 555 0134'],
		['toll-free 888', '888-555-0134'],
		['premium 900', '900 555 0134'],
		['a 976 area code', '976 555 0134'],
		['a 976 exchange', '514 976 0134'],
		['a 555 area code', '555 555 0134'],
		['a 500 personal code', '500 555 0134'],
		['a 600-series satellite code', '600 555 0134'],
		['a 700 code', '700 555 0134'],
		['an N11 area code', '411 555 0134'],
		['an N11 exchange', '514 911 0134'],
		['Jamaica', '876 555 0134'],
		['Puerto Rico', '787 555 0134'],
		['the Dominican Republic', '809 555 0134'],
		['the Bahamas', '242 555 0134'],
		['Guam', '671 555 0134'],
	])('refuses %s', (_case, phone) => {
		expect(normalizePhone(phone)).toBeUndefined();
	});
});

describe('maskPhone', () => {
	it('shows only the last two digits', () => {
		expect(maskPhone('+15145550134')).toBe('+1 ••• ••• ••34');
		expect(maskPhone('+15145550134')).not.toContain('514');
	});
});
