---
"@yesid/config": minor
"@yesid/motion": minor
"@yesid/tokens": minor
"@yesid/ui": minor
---

Remove all deprecated public contracts and Lenis smooth-scrolling helpers (owner gate waiver,
2026-11-30; see `DEPRECATION.md`):

- `@yesid/ui`: remove `CornerMeta`, `MetroStation` (and their props types), `SiteHeader.compactControls`,
  `SiteFooter.statusPrefix` and `liveLabel`, `StatusMarkStatus` `'severe'` (from `StatusMark`,
  `statusGlyph`, `statusGlyphSvg`), `SiteRoot.smoothScroll` / `scroller` / `SiteRootScroller`, and
  `data-lenis-prevent` / `scrollChain` hooks.
- `@yesid/motion`: remove `@yesid/motion/utils/lenis`, `@yesid/motion/actions/scrollChain`,
  `@yesid/motion/lenis.css`, and the `lenis` dependency.
- `@yesid/tokens`: remove `--shadow-glow-sm` (`shadow-glow-sm`) and `--shadow-cta-hover`.
- `@yesid/config`: remove `./tsconfig/base.json` (inlined into `library.json` and `svelte-kit.json`)
  and `./turbo/base.json`.
