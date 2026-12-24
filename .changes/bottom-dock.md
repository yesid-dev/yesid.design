---
"@yesid/ui": patch
---

`@yesid/ui/base.css` owns the bottom dock: the stack of floating `SurfaceRail` and `TocPill` pills below the desktop layout.

- A page with two rails and a contents pill shows three separate pills, and focus and fragment jumps leave room for the pills that are really there, including one that mounts later.
- Pills keep their gap at large text sizes. `--floating-pill-clearance` and `--floating-pill-stack-clearance` grow with the text size to match; at the default size they are still 80px and 132px plus the safe area.
- `--surface-rail-stack-offset` lifts a rail above a page's own bottom bar, with or without a pill, in addition to the dock's stacking.

Migration: no required changes. `TocPill` and `SurfaceRail` need `@yesid/ui/base.css` to stack; without it each sits alone at the bottom.
