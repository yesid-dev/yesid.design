---
"@yesid/motion": patch
"@yesid/ui": patch
---

Optimize scroll scheduling, construction prop lighting, header/TOC rendering, and motion primitives for smoother scrolling and lower layout and paint overhead:

- Share a batched read-then-write animation-frame scheduler across `scroll-reveal`, `RailTitle`, and `header-network`.
- Share a rect-invalidation cache across `magnetic` and `cursorGlow`, batch `cursorGlow` host positioning in a microtask, and coalesce pointer updates to animation frames.
- Replace `feDiffuseLighting` SVG filters in `ConstructionProps` with a radial gradient and alpha mask, remove scroll-lagging transitions on `ConstructionGround` while keeping keyboard/focus easing, scope `will-change: transform` to viewport proximity, and quantize progress writes.
- Stabilize `TocPill` width to prevent layout shifts on section changes, use an opaque pill on coarse pointers, switch the `SiteHeader` menu toggle morph to `scaleX`, add `view-transition-name: site-header`, add `overscroll-behavior: contain` on sticky rails, skip scroll observers on `RailTitle` when `clipAtHeader={false}`, run `ticker` on native `requestAnimationFrame`, and gate `blueprintScrub` on `IntersectionObserver` using `strokeDashoffset`.
