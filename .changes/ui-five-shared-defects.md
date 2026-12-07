---
"@yesid/ui": patch
---

Fix five shared component edge cases across `section-jump`, `Combobox`, `HourGrid`, `DataTable`, and `ChartLineSeries`:

- `section-jump`: round and clamp `IntersectionObserver` `rootMargin` pixel bounds to valid non-negative integers, and reset `activeId` to the first section when scrolling back above section 01 (or to the nearest section above a gap when no target intersects the landing line).
- `Combobox`: reserve the second end tap target (`2 * --size-tap-min`) only when `.combobox-clear` is mounted so placeholders keep room in narrow rails.
- `HourGrid`: restore non-zero default inline padding (`var(--hour-grid-header-padding-inline, 0.125rem)`) on `thead th` so multi-word column headers stay visually separated without altering cell sizing.
- `DataTable`: hide the trailing `·` middot separator on compact `rows` detail cells whenever the next detail cell wraps onto a new line.
- `ChartLineSeries`: draw a short centred dashed `<line>` tick for single-point `reference={true}` segments so isolated reference points remain visible while preserving existing `<polyline>` elements per run.

No migration needed.
