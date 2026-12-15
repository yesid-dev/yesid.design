---
"@yesid/auth": minor
---

Add `@yesid/auth`, the shared sign-in security engine: TOTP (`./totp`), recovery and one-time
codes (`./codes`), keyed digests with the yesid.login and Pauso legacy formats (`./digest`),
PBKDF2 password hashing with `needsRehash` and Have I Been Pwned screening (`./password`), +1 phone
normalization with the SMS denylist and masking (`./phone`), IP buckets (`./ip`), auth log
redaction (`./log`), Turnstile verification (`./turnstile`) and Telnyx SMS (`./telnyx`).

Adoption: install `yesid-auth-X.Y.Z.tgz` by URL and replace the local files listed in
`packages/auth/README.md`. Stored password hashes keep verifying unchanged; existing digests are
read through `legacyLoginDigest` or `legacyPausoDigest`.
