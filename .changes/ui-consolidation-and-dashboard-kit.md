---
"@yesid/ui": minor
"@yesid/gates": minor
---

Consolidate brand UI primitives and launch the reusable Dashboard and Reporting subpaths inside `@yesid/ui`:

- Unify `ChevronToggle` onto stroked Lucide chevron geometry (`direction="down"` and `direction="right"`), standardize `@yesid/ui/tabs` (44px tap height, primary active pill state, and built-in `station` variant), align `Button` selected/pressed states and icon spacing, migrate `TocPill` onto `@yesid/ui/sheet`, and add `Popover` alongside `Tooltip`.
- Add `@yesid/ui/input` (`Input`, `Textarea`, `Select`, `Field`, plus upgraded `SearchInput` with clear control and invalid state) matching `Combobox`, and align `DateRangePicker` styling.
- Add opt-in `reserveHeight={false}` on `Stamp` (forwarded by `FreshnessStamp`) for compact single-row live chips without extra wrapped height, and restore click-safe smooth growing `ConstructionGround` props pushing content cleanly as they rise without jumping footer links on pointer press.
- Add shared smart non-overlapping floating placement (`placeFloatingSurface`) across `ChartTooltip`, `ChartDetails`, `MapHoverCard`, `AbsentValue`, `Tooltip`, and `Popover` so chart, map, metric, and KPI tooltips stay clear of the inspected point, bar, marker, or control.
- Add grouped `@yesid/ui/dashboard` and `@yesid/ui/reporting` subpaths plus upgraded interactive `@yesid/ui/chart` (`ChartTooltip`, `ChartDetails`, `SeverityHourGrid`) and consumer-neutral `@yesid/ui/map` chrome (`MapMobileDock`, `MapCameraControls`, `MapStageOverlay`, `MapFilterGroup`, `MapHoverCard`).
- Remove verified zero-consumer dead code (`@yesid/ui/resizable` and `paneforge`, `ListingBody`, `Breadcrumb`, `StillMap`, and `13` unreferenced blueprint drawings) under owner gate waiver (`2026-11-30`), and add `@yesid/gates` drift guards for legacy solid-triangle chevrons and ad-hoc modal dialogs.
