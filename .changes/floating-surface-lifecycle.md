---
"@yesid/ui": patch
---

Unify floating surface portaling, placement, and dismissal across `ChartTooltip`, `ChartDetails`, `AbsentValue`, and `RefreshButton`:

- Notes (`AbsentValue`) and chart readings (`ChartTooltip` and pinned `ChartDetails`) render inside an enclosing dialog (`[role="dialog"]` or `[role="alertdialog"]`) instead of `document.body`, and stay within its bounds and stacking context.
- Pressing an open `AbsentValue` note keeps its enclosing `Sheet` open.
- `Escape` closes only the topmost open surface across floating notes, chart hover tooltips, pinned chart breakdowns, refresh status bubbles, and bits-ui layers (`Sheet`, `Combobox`, `Popover`, `Tooltip`), without closing an enclosing dialog.
- Hover chart tooltips also dismiss on outside pointer press and viewport resize, and notes ignore scroll inside themselves.

Migration: No required changes, unless a test or style expects these floating surfaces to be direct children of `document.body` even when opened inside a dialog.
