---
"@yesid/ui": patch
---

Grow `ConstructionGround` smoothly from `0px` to its full height (`--ground-height`) as props rise
out of the floor, removing the blank gap above the footer before the reveal starts. Keeps the inner
stage anchored at full height inside `overflow: clip` so SVGs never stretch, drives progress from
the stable top edge with invariant full-expanded scroll height for zero scroll-feedback jitter, and
preserves SSR/no-JS, reduced-motion, keyboard/focus opening, and `--construction-ground-headroom`
fixtures.
