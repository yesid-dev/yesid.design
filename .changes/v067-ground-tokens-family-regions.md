---
"@yesid/tokens": minor
"@yesid/ui": minor
---

`@yesid/tokens` adds canonical layout and construction-ground measurement tokens: `--measure-story`
(`48rem`), `--size-detail-rail-max` (`36rem`), `--size-control-rail-width` (`clamp(16rem, 24vw, 22rem)`),
`--size-support-rail-width` (`clamp(16rem, 18vw, 20rem)`), `--size-construction-ground` (`240px`),
and `--size-construction-ground-compact` (`100px`).

`ConstructionGround` now reserves its full height from first paint (`CLS = 0`) using
`--size-construction-ground` (and `--size-construction-ground-compact` below `768px`, overridable via
`--construction-ground-height`) and anchors its clipped stage flush to the footer top directly below.
The `0` to `1` reveal starts when the footer top crosses `95%` of the viewport and completes over
`min(viewportHeight * 0.25, max(48, scrollBottom - footerTopDoc - viewportHeight * 0.05))`, with
smooth `transform` and `opacity` easing under `prefers-reduced-motion: no-preference`.

`SiteRoot`, `PageSections`, `DetailFrame`, `ListingFrame`, and `ReadingFrame` accept an optional
`family?: 'marketing' | 'app'` register (and `@yesid/ui/layout` exports `ProductFamily`,
`provideProductFamily`, and `productFamily`). Setting `family` sets default dividers, rules,
presentations, footer edges, and chrome-font tokens (`[data-family="app"]` / `[data-family="marketing"]`)
while allowing a single page or subtree to override its ancestor and keeping every explicit prop
override intact. Omitting `family` preserves all existing standalone defaults.

`DetailFrame` accepts `measure="story"` to cap the symmetric three-column center track at
`min(var(--measure-story), (100% - 2 * var(--detail-grid-gap)) / 2)` and reads `--detail-rail-width`
from `--size-control-rail-width`.

`ListingBody` accepts an optional `regionKey` to remount its `sort` and `results` wrappers when
switching from loading to settled results, preventing persistent wrapper boxes from shifting when
`summary` arrives above them while keeping `header`, `search` (and its focus), and `resultCountText`
mounted.
