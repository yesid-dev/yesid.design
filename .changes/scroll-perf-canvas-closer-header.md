---
"@yesid/ui": patch
---

Reduce idle and scroll-time main-thread and compositor cost across three `@yesid/ui` primitives
without changing any public API or visual behavior:

- `ManifestoCanvas`: stop redrawing the 2D canvas on every ticker frame once nodes settle while the
  pointer is stationary, wake on pointer/resize/theme changes, and move `.manifesto__warm-glow` via
  compositor-only `transform` (`translate3d`) instead of layout-triggering `left`/`top`.
- `ConstructionGround` and `ConstructionProps`: gate passive scroll layout measurements behind an
  `IntersectionObserver` (`50%` vertical proximity margin) and skip sub-0.001 progress rewrites so
  scrolling upper page sections skips off-screen closer measurements.
- `ArticleHeader`: promote `.header__circuit-grid` with `contain: strict; will-change: transform`
  to prevent viewport-sized grid repaints during scroll.
