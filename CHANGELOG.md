# Changelog

## 0.77.0-rc.1

<!-- release-fragment: construction-scale -->
- `@yesid/ui` (minor): `ConstructionProps` and `ConstructionGround` read `--construction-scale` (default 1), which sizes the artwork for a shorter ground. Set it together with the ground's height, for example on a wide but short screen.

  Migration: no required changes.

<!-- release-fragment: made-by-line -->
- `@yesid/ui` (minor): `MadeBy` is the house credit line for a product's footer: "Made by yesid.dev" in English, "Fait par yesid.dev" in French. Place it under the product's name in `SiteFooter`'s `brand` snippet. It is opt-in, so a footer without it does not change. Its link opens a new tab and keeps `noopener` without `noreferrer`, so yesid.dev can see which product a visit came from. The page's referrer policy still decides how much is sent.

  Migration: no required changes.

<!-- release-fragment: own-link-referrer -->
- `@yesid/ui` (minor): `Wordmark`, `SiteFooter` links and `SiteHeader` menu items take `sendReferrer`, and `ProductBrand` takes `houseSendReferrer`. An external link with it keeps `noopener` and drops `noreferrer`, so a site you own can see which of your sites a visit came from. It is off by default, and the page's referrer policy still decides how much is sent.

  Migration: no required changes.

<!-- release-fragment: streamed-actions-and-header -->
- `@yesid/ui` (patch): `ActionBar` and `ArticleHeader` no longer move their parts while the page streams in. When a load painted them partly parsed, an action button stood alone in its row or its icon stood without its label, and both jumped when the rest arrived. In the header, the corner marks, the meta row, the actions and the controls did the same. The action bar now appears once, complete. The header's back link, title and subtitle still paint at once, and its other parts wait for the whole header.

  `SiteHeader`, `SiteFooter` and `AppFrame` already waited like this, but without an end: if the response was cut inside one of them, it stayed invisible for good. All five now wait for 3 seconds at most and then show what arrived. They no longer wait on paper.

  Migration: no required changes. Each of the five ends with a hidden element, so check your own CSS or tests if they count the children of `ActionBar` or `ArticleHeader`, or use `:last-child` inside them.

<!-- release-fragment: unfiltered-sheet-motion -->
- `@yesid/ui` (minor): `Sheet` and its backdrop slide and fade in and out without animating a `filter`. The step drew nothing, but WebKit on Linux can crash the page in the frame where an animated filter ends. Movement, opacity and timing are the same.

  `@yesid/ui/base.css` replaces the `enter` and `exit` keyframes of `tw-animate-css`, so its `blur-in`, `blur-in-*`, `blur-out` and `blur-out-*` utilities no longer blur.

  Migration: remove any local `enter` and `exit` keyframes that only drop the filter. The last keyframes win, so importing `tw-animate-css` again after `base.css`, or declaring your own `enter` or `exit` in a later `@theme` block or stylesheet, brings back any filter they contain.
