---
"@yesid/ui": patch
---

Fix two defects found while rehearsing v0.76.0-rc.1.

- Closing a pinned `ChartDetails` reading with Escape returns focus to the chart without opening the reading again as a tooltip, so the next Escape closes the enclosing `Sheet`.
- The package type-checks in a project that also loads service-worker types.

Migration: a site with a Content Security Policy that hardcodes the theme boot hash needs the new value from `@yesid/ui/boot.json`. Nothing else changes.
