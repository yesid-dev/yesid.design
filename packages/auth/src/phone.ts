/** North American (+1) phone numbers for SMS sign-in: normalization with the SMS policy, and masking. */

const NANP_E164 = /^\+1[2-9]\d{2}[2-9]\d{6}$/u;
const MAX_TYPED_LENGTH = 32;

/**
 * Canonical E.164 `+1NXXNXXXXXX` for a typed number in Canada, the 50 US states or DC, forgiving
 * spaces, dashes, dots, parentheses and a leading `1` or `+1`. Undefined for anything else:
 * letters, other country codes, and every +1 number an SMS code is never sent to (see below), so
 * no SMS can reach a toll-fraud or premium route.
 */
export function normalizePhone(input: unknown): string | undefined {
	if (typeof input !== 'string') return undefined;
	const trimmed = input.trim();
	if (!trimmed || trimmed.length > MAX_TYPED_LENGTH || !/^\+?[\d\s().-]+$/u.test(trimmed)) return undefined;
	const digits = trimmed.replace(/\D/gu, '');
	let national: string;
	if (trimmed.startsWith('+') || digits.length === 11) {
		if (digits.length !== 11 || !digits.startsWith('1')) return undefined;
		national = digits.slice(1);
	} else if (digits.length === 10) {
		national = digits;
	} else {
		return undefined;
	}
	const e164 = `+1${national}`;
	return NANP_E164.test(e164) && smsAllowed(e164) ? e164 : undefined;
}

/**
 * Area codes an SMS code is never sent to: toll-free and premium; non-geographic, machine,
 * satellite and special-service codes; and +1 members outside Canada and the US states and DC,
 * a known toll-fraud route.
 */
const NO_SMS_AREA_CODES: ReadonlySet<string> = new Set([
	// Toll-free and premium.
	'800', '822', '833', '844', '855', '866', '877', '880', '881', '882', '883', '884', '885', '886',
	'887', '888', '889', '900', '976',
	// Non-geographic, PCS and machine, Canadian satellite (600 series), special and reserved.
	'456', '500', '521', '522', '523', '524', '525', '526', '527', '528', '529', '532', '533', '544',
	'555', '566', '577', '588', '600', '622', '633', '644', '655', '677', '688', '700', '710', '950',
	// Caribbean, Atlantic and Pacific members and territories.
	'242', '246', '264', '268', '284', '340', '345', '441', '473', '649', '658', '664', '670', '671',
	'684', '721', '758', '767', '784', '787', '809', '829', '849', '868', '869', '876', '939',
]);

const isServiceCode = (code: string) => code[1] === '1' && code[2] === '1';

/** Canada, the 50 US states and DC only, and never an N11 service code or a `976` exchange. */
function smsAllowed(e164: string): boolean {
	const area = e164.slice(2, 5);
	const exchange = e164.slice(5, 8);
	return !NO_SMS_AREA_CODES.has(area) && exchange !== '976' && !isServiceCode(area) && !isServiceCode(exchange);
}

/** A canonical number masked to its last two digits, such as `+1 ••• ••• ••23`. */
export function maskPhone(e164: string): string {
	return `+1 ••• ••• ••${e164.slice(-2)}`;
}
