---
"@yesid/ui": minor
---

`Wordmark`, `SiteFooter` links and `SiteHeader` menu items take `sendReferrer`, and `ProductBrand` takes `houseSendReferrer`. An external link with it keeps `noopener` and drops `noreferrer`, so a site you own can see which of your sites a visit came from. It is off by default, and the page's referrer policy still decides how much is sent.

Migration: no required changes.
