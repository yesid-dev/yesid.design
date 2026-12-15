import { describe, expect, it } from 'vitest';
import { ipBucket } from './ip';

describe('ipBucket', () => {
	it.each([
		['203.0.113.7', '203.0.113.7'],
		[' 203.0.113.7 ', '203.0.113.7'],
		['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::/64'],
		['2001:DB8:1:2:ffff:ffff:ffff:ffff', '2001:db8:1:2::/64'],
		['2001:db8:1:2::1', '2001:db8:1:2::/64'],
		['2001:0db8:0001:0002::', '2001:db8:1:2::/64'],
		['2001:db8::1', '2001:db8:0:0::/64'],
		['::1', '0:0:0:0::/64'],
		['[2001:db8:1:2::1]', '2001:db8:1:2::/64'],
		['fe80::1%eth0', 'fe80:0:0:0::/64'],
		['::ffff:203.0.113.7', '203.0.113.7'],
		['::ffff:cb00:7107', '203.0.113.7'],
		['64:ff9b::203.0.113.7', '64:ff9b:0:0::/64'],
	])('buckets %j as %s', (ip, bucket) => {
		expect(ipBucket(ip)).toBe(bucket);
	});

	it('puts every address of one /64 in one bucket and another /64 in another', () => {
		expect(ipBucket('2001:db8:1:2::a')).toBe(ipBucket('2001:db8:1:2:ffff::b'));
		expect(ipBucket('2001:db8:1:2::a')).not.toBe(ipBucket('2001:db8:1:3::a'));
	});

	it.each([null, undefined, '', '   ', '[]', '[   ]', '%eth0', '[%eth0]'])('shares the unknown bucket for the missing address %j', (ip) => {
		expect(ipBucket(ip)).toBe('unknown');
	});

	it.each([
		['an invalid IPv6', '2001:db8::1::2', '2001:db8::1::2'],
		['too many hextets', '1:2:3:4:5:6:7:8:9', '1:2:3:4:5:6:7:8:9'],
		['an out-of-range octet', '::ffff:203.0.113.999', '::ffff:203.0.113.999'],
		['a name', 'Example.Test', 'example.test'],
	])('keeps %s as its own bucket', (_case, ip, bucket) => {
		expect(ipBucket(ip)).toBe(bucket);
	});

	it('bounds the bucket of an oversized value', () => {
		expect(ipBucket('x'.repeat(10_000))).toHaveLength(64);
	});
});
