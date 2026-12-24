# @yesid/auth

The sign-in security engine the products share. Each product keeps its own sign-in pages,
sessions and Better Auth setup; this package holds the primitives underneath, so a change in
cryptography or security practice is made once here and reaches every product through its next
release ([D24](https://github.com/yesid-dev/yesid.design/blob/v0.75.1/docs/DECISIONS.md#d24-one-sign-in-security-engine-separate-sign-in-products)).

It is framework-free and uses WebCrypto only, so it runs on workerd (Cloudflare Workers), Bun and
Node 22 or newer. It has no dependency, and no Better Auth plugin, D1 table, session, cookie or UI.
Nothing in it logs.

## Interface

The root export and one subpath per area are public. The exact interface is in
[`api-reports/auth.api.md`](https://github.com/yesid-dev/yesid.design/blob/v0.75.1/api-reports/auth.api.md).

| Subpath | Exports | Does |
| --- | --- | --- |
| `./totp` | `newTotpSecret`, `totpStep`, `totpCode`, `matchStep`, `otpauthUri` | RFC 6238 authenticator codes: 6 digits, 30 s, HMAC-SHA1, 160-bit base32 secrets |
| `./codes` | `newRecoveryCodes`, `normalizeRecoveryCode`, `newNumericCode` | Ten `xxxxx-xxxxx` recovery codes without look-alikes; uniform six-digit codes |
| `./digest` | `keyedDigest`, `verifyKeyedDigest`, `oneTimeCodeDigest`, `timingSafeEqual`, `legacyLoginDigest`, `legacyPausoDigest` and their `verify…` | Domain-separated keyed digests and constant-time comparison |
| `./password` | `hashPassword`, `verifyPassword`, `checkPasswordBreach`, `PASSWORD_MAX_LENGTH` | PBKDF2-SHA256 hashes with a rehash signal; Have I Been Pwned by k-anonymity |
| `./phone` | `normalizePhone`, `maskPhone` | +1 numbers to `+1NXXNXXXXXX` under the SMS denylist; masking to the last two digits |
| `./ip` | `ipBucket` | Rate-limit bucket of a client address: IPv4 as is, IPv6 by `/64`, missing as `unknown` |
| `./log` | `redactAuthLogText` | Auth library log text with URLs and addresses masked, in linear time |
| `./turnstile` | `verifyTurnstile` | Cloudflare siteverify, failing closed |
| `./telnyx` | `sendTelnyxSms` | One SMS through Telnyx, without logging |

## Areas

### Authenticator codes

```ts
import { matchStep, newTotpSecret, otpauthUri } from '@yesid/auth/totp';

const secret = newTotpSecret(); // store it encrypted
const uri = otpauthUri({ issuer: 'yesid.dev', account: email, secret }); // the QR code

const step = await matchStep(secret, code, row.last_step); // undefined: refuse
// Accept only if this write moves last_step forward, so two simultaneous uses cannot both pass:
// UPDATE … SET last_step = ?step WHERE … AND (last_step IS NULL OR last_step < ?step)
```

`matchStep` allows one step of drift either side, computes and compares all three candidates in
constant time, and returns a step only if it is later than `lastStep`. It throws on a secret that
is not base32 or holds fewer than 128 bits, rather than verifying against it.

### Recovery and one-time codes

`newRecoveryCodes()` returns ten codes for the person to keep; store only their digests.
`normalizeRecoveryCode(input)` forgives case, spaces and dashes and returns the canonical form,
or undefined for anything that cannot be a recovery code. `newNumericCode()` is a uniform
six-digit code with leading zeros kept. Both draw from the CSPRNG by rejection sampling.

### Keyed digests

```ts
import { keyedDigest, oneTimeCodeDigest } from '@yesid/auth/digest';

await keyedDigest(env.BETTER_AUTH_SECRET, 'recovery-code', normalized);
await oneTimeCodeDigest(env.BETTER_AUTH_SECRET, { purpose: 'sign-in', owner: userId, target: phone, code });
```

A digest is bound to its domain, so a digest for one purpose never matches another. The secret
must be at least 32 bytes. Pass a list for a value made of several fields; it is encoded
unambiguously. `oneTimeCodeDigest` binds an emailed or texted code to its purpose, owner and
target, so both products digest codes the same way. Compare digests with `timingSafeEqual`, or
find the row by digest in SQL.

### Passwords

```ts
import { hashPassword, verifyPassword, checkPasswordBreach } from '@yesid/auth/password';

const { ok, needsRehash } = await verifyPassword({ password, hash: account.password });
if (ok && needsRehash) await saveHash(account.id, await hashPassword(password));
```

Better Auth takes `password: { hash: hashPassword, verify: async (data) => (await verifyPassword(data)).ok }`;
the rehash runs in the product's sign-in hook, where the plain password is still in hand.
`checkPasswordBreach(password, { fetch })` returns `'breached'`, `'clear'` or `'unavailable'`
(any error, refusal or timeout, 2.5 s by default, or a reply with any line that is not a
`<suffix>:<count>` row); the product decides whether
`'unavailable'` blocks the person. Minimum length is product policy; the maximum is
`PASSWORD_MAX_LENGTH` (128).

### Phone numbers

`normalizePhone(input)` reads a typed number, forgiving spaces, dashes, dots, parentheses and a
leading `1` or `+1`, and returns `+1NXXNXXXXXX` only for Canada, the 50 US states and DC. It
refuses toll-free, premium (`900`, `976`), N11, non-geographic and satellite codes and the +1
members outside Canada and the US, so no SMS can reach a toll-fraud route. `maskPhone` shows the
last two digits: `+1 ••• ••• ••34`.

### IP buckets and log redaction

`ipBucket(request.headers.get('cf-connecting-ip'))` returns the key a per-IP budget counts under:
one bucket per IPv4 address, one per IPv6 `/64` (a subscriber usually holds the whole prefix),
and the shared `unknown` bucket when there is no address. Digest it before storing it.

`redactAuthLogText(message)` keeps the first 240 characters of a log message with URLs (a
rejected `Referer` or `callbackURL` can carry a capability token) and email addresses masked. A
relative URL counts: a path, a dotted host with a path, or anything with a query. It scans at most
1 024 characters, because the text can be request data of any length, and drops the token cut at
that limit, which no pattern could recognize.

### Turnstile and Telnyx

```ts
const human = await verifyTurnstile({
	secret: env.TURNSTILE_SECRET_KEY,
	token: request.headers.get('X-Turnstile-Token'),
	remoteIp: request.headers.get('cf-connecting-ip'),
	expectedHostname: url.hostname,
	expectedAction: 'sign-in', // optional
});

const sent = await sendTelnyxSms({ apiKey: env.TELNYX_API_KEY, from: env.TELNYX_FROM, to, text });
if (!sent.ok) console.error('SMS refused', sent.status); // never the number or text
```

`verifyTurnstile` fails closed on a missing secret, token or hostname, an oversized token, a
refusal, a network error, a timeout (5 s by default), a malformed reply, or a hostname or action
other than the expected one. `expectedCdata` binds a token to one tenant when several share a
hostname; without it, a token that carries cdata is refused. There is no development bypass; a
product that wants one decides that before calling. `sendTelnyxSms` returns `{ ok: true }`, or
`{ ok: false, status }` when Telnyx answered with an error, or `{ ok: false }` for a missing
setting, network error or timeout (10 s by default). Both take an injectable `fetch`.

## Stored formats

What this package writes and products store is versioned in the value, and changes follow the
[stored-format rules](https://github.com/yesid-dev/yesid.design/blob/v0.75.1/docs/DEPRECATION.md#stored-formats).

| Value | Current format | Also verifies |
| --- | --- | --- |
| Password hash | `pbkdf2-sha256$100000$<16-byte salt, base64>$<32-byte digest, base64>` | `pbkdf2-sha256` at 10 000 to 99 999 iterations, with `needsRehash` |
| Keyed digest | `kd1:<base64url HMAC-SHA256>`, key = HKDF-SHA256(secret, salt `yesid.auth keyed digest v1`, info = domain), message = each part as a 4-byte big-endian length and its UTF-8 bytes | `legacyLoginDigest`, `legacyPausoDigest` (named, opt-in) |
| TOTP secret | 32 base32 characters (160 bits) | Any base32 secret of at least 128 bits |

Password parsing is strict: the exact scheme name, a canonical decimal iteration count, padded
canonical base64 of exactly 16 and 32 bytes, and nothing after the digest. A malformed,
truncated or unknown hash never verifies. 100 000 iterations is the most workerd allows.

### Rehash path

The preferred scheme and parameters live in `password.ts`. When they change, for example to
Argon2id once workerd supports it, the new scheme is added beside `pbkdf2-sha256` and becomes
preferred. Every stored hash keeps verifying; a successful `verifyPassword` against an older one
returns `needsRehash: true`, and the product stores `hashPassword(password)` before finishing that
sign-in. Removing the old scheme waits until each product confirms none of its hashes still use
it.

## Adopting in yesid.login

| Local code | Becomes |
| --- | --- |
| `src/totp.ts`: `newTotpSecret`, `totpAt`, `matchStep`, `currentStep`, `otpauthUri(secret, account)` | `@yesid/auth/totp`: `newTotpSecret`, `totpCode`, `matchStep`, `totpStep`, `otpauthUri({ issuer: 'yesid.dev', account, secret })` (same URI) |
| `src/totp.ts`: `newRecoveryCodes`, `normalizeRecoveryCode` | `@yesid/auth/codes` (same format) |
| `src/password.ts`: `hashPassword`, `verifyPassword`, `passwordBreached` | `@yesid/auth/password`: `hashPassword`, `verifyPassword` (returns `{ ok, needsRehash }`), `checkPasswordBreach(password, { fetch })`. `PASSWORD_MIN` stays local. Stored hashes verify unchanged. |
| `src/phone.ts`: `normalizePhone`, `maskPhone` | `@yesid/auth/phone` (same mask). The denylist is new for yesid.login: check that no `user.phone_number` sits in a refused range first. |
| `src/code-requests.ts`: `keyedDigest` | New rows: `keyedDigest` from `@yesid/auth/digest`. Existing rows: `legacyLoginDigest` (same arguments). |
| `src/code-requests.ts`: the IP passed to `claimCodeCheck` | `ipBucket(request.headers.get('cf-connecting-ip'))`, which buckets IPv6 by `/64` instead of the full address |
| `src/sms.ts`: `randomCode`, `postTelnyx`, the `sms-otp-*` digests | `newNumericCode`, `sendTelnyxSms` (log the returned status in the product), `oneTimeCodeDigest` |
| Turnstile verification in the pending PR | `verifyTurnstile` (same input) |

Budget and SMS-code rows live at most a day: switch them to `keyedDigest` in one release, and the
old rows age out. Recovery-code digests live until used: read both during the move
(`DELETE … WHERE user_id = ? AND digest IN (?kd1, ?legacy)`) and write only `kd1:`; renewing codes
replaces the rest.

## Adopting in Pauso

| Local code (`packages/core/src`) | Becomes |
| --- | --- |
| `auth/lib/codes.ts`: `generateBackupCodes`, `normalizeBackupCode`, `generateNumericCode` | `newRecoveryCodes`, `normalizeRecoveryCode` (undefined instead of the raw input), `newNumericCode` |
| `auth/lib/codes.ts`: `keyedDigest`, `backupCodeDigest` | New digests: `keyedDigest`. Existing backup codes: `` `h1:${await legacyPausoDigest({ secret }, 'backup-code', code)}` `` (`isBackupCodeDigest` must also recognize `kd1:`). |
| `auth/lib/short-codes.ts`: `digest` over `[...key, target, code].join('\u0000')` | New issuances: `oneTimeCodeDigest`. Codes issued before the switch: `legacyPausoDigest({ secret, purpose }, digestDomain, message)` for their remaining lifetime (at most 10 minutes). |
| `keys/index.ts`: `timingSafeEqualBytes`, `timingSafeEqualStrings` | `timingSafeEqual`. `keyFor`, `rootKey` and the token keyring stay in Pauso. |
| `auth/lib/password.ts` | `@yesid/auth/password`. `PASSWORD_MIN_LENGTH` stays local. Stored hashes verify unchanged. |
| `auth/lib/phone.ts`: `normalizeLoginPhone`, `isAllowedLoginPhone`, `maskLoginPhone` | `normalizePhone` (same denylist, undefined instead of null), `normalizePhone(e164) === e164`, `maskPhone` (last two digits instead of four: a copy change) |
| `runtime/turnstile.ts`: `verifyTurnstileToken` | `verifyTurnstile`; the `development` and `demo` bypass stays in Pauso's wrapper, and `expectedCdata` carries the tenant binding |
| `runtime/lib/client-ip.ts`: `normalizeClientIpForBudget` | `ipBucket` |
| `auth/lib/instance.ts`: the message text of `redactedAuthLog` | `redactAuthLogText` |

Pauso's TOTP stays in Better Auth's `twoFactor` plugin for now. Its secrets are a random string
whose UTF-8 bytes are the key; to move to `matchStep`, pass the base32 of those bytes (what its
otpauth URI already carries). The budget bucket digests in `runtime/budget.ts` keep their own
format until the budget tables move.

## Patterns that stay in the products

The package holds no storage, so these stay in each product, written the same way in both:

- **Claim the attempt first.** Count an attempt with one atomic update (`attempts = attempts + 1
  WHERE attempts < max AND expires_at > now RETURNING …`) before comparing, so simultaneous
  guesses cannot exceed the budget.
- **Scoped deletes.** Delete a code on send failure, exhaustion or use by its digest as well as
  its key, so a code re-issued meanwhile survives.
- **Anti-enumeration.** For an unknown address or number, store the digest of a value that is
  never sent, and answer every refusal the same way after the same minimum time.
- **Authenticator enrollment, one winner.** Check the code against the pending secret with no
  side effect. Then let one conditional write win: mark it confirmed `WHERE` not yet confirmed
  `AND secret =` the secret that was checked, and store the recovery codes in the same batch only
  if that write changed a row. Only the winner signs out other sessions (and rotates its own, if
  the product rotates sessions); a loser changes nothing. A restarted enrollment never overwrites
  a confirmed secret: guard the upsert with `WHERE confirmed_at IS NULL`, or refuse
  `UPDATE OF secret` on a confirmed row with a trigger. Avoid flows that enable, rotate and
  confirm as separate unconditional writes, as Better Auth's two-factor `verifyTOTP` and
  `enableTwoFactor` restart do. References: yesid.login `src/second-factor.ts` (`startTwoStep`,
  `confirmTwoStep`, `storeRecoveryCodes`); Pauso `auth/lib/instance.ts` (`totpEnrollment`) and
  migration `0030`.
- **Mailbox proof.** A person with no password and no two-step proves the current mailbox before
  adding a first password, enrolling TOTP, changing email, exporting or deleting.

Later work, outside v1: the D1 budget and short-code tables, Better Auth plugins, WebAuthn,
sessions and cookies.

## Develop

```sh
bun run --cwd packages/auth test
bun run --cwd packages/auth check
```
