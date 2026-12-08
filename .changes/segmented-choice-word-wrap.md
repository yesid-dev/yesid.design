---
"@yesid/ui": patch
---

`SegmentedChoice` (`variant="joined-grid"`) now keeps words whole at narrow widths and 200% text size instead of splitting them mid-word. The grid uses `repeat(auto-fit, minmax(min(100%, max(var(--segmented-choice-min-column, 7em), calc(50% - 1px))), 1fr))` so it keeps two columns at normal text sizes and drops to one column when enlarged text would split a word; segments lay out as `inline-grid` with `minmax(0, 1fr)` and `overflow-wrap: break-word` so overly long single words still break as a last resort instead of overflowing their button; dividers are painted via a `1px` grid gap over `--border`; and forced-colors mode keeps explicit segment borders, `Highlight`/`HighlightText` with `box-shadow: none` on both enabled and disabled active segments, a `CanvasText` focus ring on `default`/`fit-row`, and a contrasting inset `HighlightText` focus outline on `joined-grid`.

No migration needed.
