/**
 * The rate-limit bucket of a client address. One IPv6 subscriber usually holds a whole `/64`, so
 * every address inside it shares one bucket; IPv4, including IPv4-mapped IPv6, keeps one bucket
 * per address. Digest the bucket (`keyedDigest`) before storing it.
 */

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/u;
const HEXTET = /^[0-9a-f]{1,4}$/u;
const MAX_ADDRESS_LENGTH = 64;

function parseIpv4(value: string): readonly number[] | undefined {
	const match = IPV4.exec(value);
	if (!match) return undefined;
	const octets = match.slice(1).map(Number);
	return octets.every((octet) => octet <= 255) ? octets : undefined;
}

/** Expands an IPv6 literal, with `::` and an optional dotted IPv4 tail, to eight hextets. */
function expandIpv6(value: string): readonly number[] | undefined {
	let text = value;
	const lastColon = text.lastIndexOf(':');
	if (text.slice(lastColon + 1).includes('.')) {
		const v4 = parseIpv4(text.slice(lastColon + 1));
		if (!v4) return undefined;
		text = `${text.slice(0, lastColon + 1)}${((v4[0]! << 8) | v4[1]!).toString(16)}:${((v4[2]! << 8) | v4[3]!).toString(16)}`;
	}
	const halves = text.split('::');
	if (halves.length > 2) return undefined;
	const parse = (part: string): number[] | undefined => {
		if (part === '') return [];
		const out: number[] = [];
		for (const piece of part.split(':')) {
			if (!HEXTET.test(piece)) return undefined;
			out.push(Number.parseInt(piece, 16));
		}
		return out;
	};
	const head = parse(halves[0] ?? '');
	const tail = halves.length === 2 ? parse(halves[1] ?? '') : [];
	if (!head || !tail) return undefined;
	const total = head.length + tail.length;
	if (halves.length === 1) return total === 8 ? head : undefined;
	if (total > 7) return undefined;
	return [...head, ...new Array<number>(8 - total).fill(0), ...tail];
}

/**
 * The bucket key of a client address (`CF-Connecting-IP`): an IPv4 address as is, IPv4-mapped
 * IPv6 as its IPv4 address, other IPv6 as its `/64` prefix (`2001:db8:1:2::/64`), and a missing
 * address as `unknown`, one shared bucket rather than an unlimited one. Anything else unparsable
 * is its own bucket, trimmed and lowercased.
 */
export function ipBucket(ip: string | null | undefined): string {
	let value = (ip ?? '').trim().toLowerCase().slice(0, MAX_ADDRESS_LENGTH);
	if (value.startsWith('[') && value.endsWith(']')) value = value.slice(1, -1);
	const zone = value.indexOf('%');
	if (zone >= 0) value = value.slice(0, zone);
	value = value.trim();
	if (!value) return 'unknown';
	if (!value.includes(':')) return value;
	const hextets = expandIpv6(value);
	if (!hextets) return value;
	if (hextets.slice(0, 5).every((hextet) => hextet === 0) && hextets[5] === 0xffff) {
		const [high, low] = [hextets[6]!, hextets[7]!];
		return [high >> 8, high & 0xff, low >> 8, low & 0xff].join('.');
	}
	return `${hextets
		.slice(0, 4)
		.map((hextet) => hextet.toString(16))
		.join(':')}::/64`;
}
