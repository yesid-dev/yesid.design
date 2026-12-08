---
"@yesid/ui": patch
---

`SegmentedChoice` (`variant="joined-grid"`) now keeps words whole at narrow widths and 200% text size instead of splitting them mid-word. The grid uses `repeat(auto-fit, minmax(min(100%, max(var(--segmented-choice-min-column, 7em), calc(50% - 1px))), 1fr))` so it keeps two columns at normal text sizes and drops to one column when enlarged text would split a word, segments use `overflow-wrap: break-word`, dividers are painted via a `1px` grid gap over `--border`, and forced-colors mode keeps explicit segment borders, `Highlight`/`HighlightText` on both enabled and disabled active segments, and a contrasting inset `HighlightText` focus outline.

No migration needed.
