---
"@yesid/analytics": minor
"@yesid/gates": minor
"@yesid/motion": minor
"@yesid/seo-kit": patch
"@yesid/tokens": minor
"@yesid/ui": minor
---

Holistic architecture consolidation across `@yesid/*` packages (owner-approved removal baseline: `v0.71.0` commit `1dd2c07f`).

### Repatriated single-consumer surfaces
- **`yesid.dev`**: Copy `@yesid/ui/blueprints/*`, `BlueprintShell`, and `ManifestoCanvas` from `v0.71.0` (`1dd2c07f`) into app-local components, and pass `ManifestoCanvas` through `ArticleHeader`'s `canvas` snippet where needed.
- **`transit`**: Copy `@yesid/ui/map/*`, `StopLadder`, `BandBar`, and `@yesid/analytics/vitals` from `v0.71.0` (`1dd2c07f`) into app-local modules.

### Public barrel, prop, and component migrations
- **Single owning subpaths**: Import brand components from `@yesid/ui/brand` (no longer re-exported from root `@yesid/ui`), `SearchInput` from `@yesid/ui/brand` (removed from `@yesid/ui/input`), `placeFloatingSurface` from `@yesid/ui/tooltip` (removed from `@yesid/ui/chart`), layout/brand primitives from `@yesid/ui/layout` or `@yesid/ui/brand` (removed cross-barrel duplicates from `@yesid/ui/dashboard`), and brand/table primitives from `@yesid/ui/brand` or `@yesid/ui/table` (removed cross-barrel duplicates from `@yesid/ui/reporting`).
- **Collapsed shallow dashboard/reporting wrappers**: Replace `ResourceBoundary` with direct `{#if}` / `EdgeState`, `MaybeValue` with `{#if value == null}<AbsentValue .../>`, `FreshnessStamp` with `Stamp`, `SwitchRow` / `LivePauseSwitch` with `@yesid/ui/switch`, `ScrollCue` with `base.css` scroll-state cues, and `ReportAnswer` with `@yesid/ui/brand`'s `AnswerLead` (which now supports `statement`, `evidence`, and `class`).
- **Removed props and runtime internals**: Removed `Masthead.cornerMeta`, `FilterGroup.selectedStyle` (consistent filled style is now the only style), `RefreshButton.fixedTapTarget`, `NavigationLifecycle.subscribeNavigation`, `CursorGlowParams.radius`, zero-consumer `@yesid/motion` actions `cardParallax` and `sectionGlow`, and runtime `*Variants` exports on `Badge`, `Button`, `SheetContent`, and `TabsList` (use the exported string union types instead).
- **CSP boot script hash**: Update any hardcoded CSP hash for `themeBootScript` from `@yesid/ui/boot.json`. `injectThemeBoot` now gates footer balancing with `data-balanced-footers` and avoids mounting section observers/timers on pages without collapsible sections.

### Runtime, bundle, and tooling improvements
- **`@yesid/motion`**: `pressBounce` uses Web Animations API (zero GSAP dependency); `wordmarkHover` loads only `gsap` + `SplitText` without `ScrollTrigger`; `ticker` detaches from `gsap.ticker` when idle; `cursorGlow` and `magnetic` cache bounding rects instead of reading layout on every pointer pixel.
- **`@yesid/seo-kit`**: Lazy base64 font decoding on first access and dynamic `satori` import inside `renderSatoriPng`.
- **`@yesid/tokens`**: Added `@yesid/tokens/surface` (`DARK_BACKGROUND`) so `SeoHead` no longer bundles `tokens.json`; consolidated light-theme shadows and `--border-brand` into `tokens.json` -> `tokens.css` and dropped the duplicate dark `@media` block.
- **`@yesid/gates`**: Added `collectTextFiles` and optional `snapshot?: FileSnapshot` across `styleRegressionViolations`, `brandHexViolations`, `tvOnlyInUiViolations`, and `uiConsolidationViolations` for single-pass tree scanning.
- **`@yesid/ui`**: Open-gated global listeners and portals in `AbsentValue`, `RefreshButton`, `ChartDetails`, `ChartTooltip`, `sheet/drag.ts`, and `ConstructionGround`; deepened `SiteHeader` and dropped `'style'` from its root `MutationObserver`; unified `ResizeObserver` usage on `observeSize`; eliminated hot-path scroll reflows in `SurfaceRail`, `links-fit`, `scroll-edges`, and `DataTable`.
