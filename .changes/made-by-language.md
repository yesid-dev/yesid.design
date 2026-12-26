---
"@yesid/ui": patch
---

The link in `MadeBy` opens yesid.dev in the page's language: `https://yesid.dev/fr` from a French page. Before, it always opened the English page.

Migration: no required changes. A product's test that expects the English address on French pages needs the new one.
