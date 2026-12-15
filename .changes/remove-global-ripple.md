---
"@yesid/motion": minor
"@yesid/tokens": minor
"@yesid/ui": patch
---

Remove the global click ripple (`@yesid/motion/utils/globalRipple`, `@yesid/motion/ripple.css`), the `--z-ripple` / `--z-index-ripple` token, and `data-ripple-exempt` attributes from `ChartDetails` and `ChartTooltip` (owner-approved removal, see `DEPRECATION.md`).

Migration: remove `@yesid/motion/ripple.css` and `initGlobalRipple` imports/calls and drop any `data-ripple-exempt` attributes.
