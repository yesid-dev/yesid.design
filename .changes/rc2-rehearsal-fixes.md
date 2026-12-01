---
"@yesid/ui": patch
---

Fix five layout, reveal, and cascade regressions found during consumer rehearsal: keep `TocPill` hidden on desktop (`lg:hidden` is no longer overridden by unlayered `display: flex`), clamp detented `SheetContent` to `max-h-dvh` instead of `max-h-none` so short viewports never clip, size `MapCameraControls` icon buttons from `--size-tap-min` instead of `rem` utilities so 200% text enlargement does not cause map chrome overlap, restore fixed-height zero-CLS `ConstructionGround` from `v0.70.3` so footer geometry stays stable during scroll, and wrap the attribute-selector branch in `station-tabs.css` with `:where(...)` so `.station-tab` retains single-class specificity for Svelte-scoped overrides.
