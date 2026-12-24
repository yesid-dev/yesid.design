# Changelog

## 0.76.0-rc.2

<!-- release-fragment: candidate-fixes -->
- `@yesid/ui` (patch): Fix two defects found while rehearsing v0.76.0-rc.1.

  - Closing a pinned `ChartDetails` reading with Escape returns focus to the chart without opening the reading again as a tooltip, so the next Escape closes the enclosing `Sheet`.
  - The package type-checks in a project that also loads service-worker types.

  Migration: a site with a Content Security Policy that hardcodes the theme boot hash needs the new value from `@yesid/ui/boot.json`. Nothing else changes.

## 0.76.0-rc.1

<!-- release-fragment: bottom-dock -->
- `@yesid/ui` (patch): `@yesid/ui/base.css` owns the bottom dock: the stack of floating `SurfaceRail` and `TocPill` pills below the desktop layout.

  - A page with two rails and a contents pill shows three separate pills, and focus and fragment jumps leave room for the pills that are really there, including one that mounts later.
  - Pills keep their gap at large text sizes. `--floating-pill-clearance` and `--floating-pill-stack-clearance` grow with the text size to match; at the default size they are still 80px and 132px plus the safe area.
  - `--surface-rail-stack-offset` lifts a rail above a page's own bottom bar, with or without a pill, in addition to the dock's stacking.

  Migration: no required changes. `TocPill` and `SurfaceRail` need `@yesid/ui/base.css` to stack; without it each sits alone at the bottom.

<!-- release-fragment: floating-surface-lifecycle -->
- `@yesid/ui` (patch): Unify floating surface portaling, placement, and dismissal across `ChartTooltip`, `ChartDetails`, `AbsentValue`, and `RefreshButton`:

  - Notes (`AbsentValue`) and chart readings (`ChartTooltip` and pinned `ChartDetails`) render inside an enclosing dialog (`[role="dialog"]` or `[role="alertdialog"]`) instead of `document.body`, and stay within its bounds and stacking context.
  - Pressing an open `AbsentValue` note keeps its enclosing `Sheet` open.
  - `Escape` closes only the topmost open surface across floating notes, chart hover tooltips, pinned chart breakdowns, refresh status bubbles, and bits-ui layers (`Sheet`, `Combobox`, `Popover`, `Tooltip`), without closing an enclosing dialog.
  - Hover chart tooltips also dismiss on outside pointer press and viewport resize, and notes ignore scroll inside themselves.

  Migration: No required changes, unless a test or style expects these floating surfaces to be direct children of `document.body` even when opened inside a dialog.

<!-- release-fragment: reviewed-defects -->
- `@yesid/ui` (patch), `@yesid/auth` (patch): Fix five defects.

  - A closed `CollapsibleSection` with a `permalink` reports `aria-expanded="false"` on its button before hydration. The theme boot script changes, so read the new CSP `hash` from `@yesid/ui/boot.json`.
  - Scroll reveals follow the newest crossing when the browser reports several at once, so `ConstructionGround` keeps up after a long task.
  - `Skeleton` pulses twice (four seconds) and then rests.
  - `Collapsible.Trigger` with a `child` snippet leaves the child's own `data-slot` in place. Select the trigger with `[data-collapsible-trigger]`.
  - `redactAuthLogText` also masks URLs without a scheme, such as `/verify?token=...`, and addresses with a percent-encoded `@`.

  Migration: a site with a Content Security Policy that hardcodes the theme boot hash needs the new value from `@yesid/ui/boot.json`. Code that selects `[data-slot="collapsible-trigger"]` on a trigger with a `child` snippet needs `[data-collapsible-trigger]`. Nothing else changes.

<!-- release-fragment: scroll-observation -->
- `@yesid/motion` (minor), `@yesid/ui` (patch): Add `@yesid/motion/utils/scroll` (Experimental): `observeScrollReveal`, `scrollFrame`, `requestFrame`, `cancelFrame` and `observeSize`. `@yesid/ui` and `blueprintScrub` share it, so every scroll effect on a page runs in one animation frame.

  - `blueprintScrub` also redraws when the page above it changes height, and completes the drawing when reduced motion turns on.

  Migration: no required changes.

<!-- release-fragment: section-state -->
- `@yesid/ui` (patch): Collapsible sections decide their open state in one module that both the theme boot script and the Svelte sections run, so a section looks and reads the same before and after hydration whatever its header shape.

  Migration: a site with a Content Security Policy that hardcodes the theme boot hash needs the new value from `@yesid/ui/boot.json`. Nothing else changes.

<!-- release-fragment: site-header-menu-session -->
- `@yesid/ui` (patch): Preserve open mobile menu groups and focused link identity when handing off a pre-hydration `SiteHeader` fallback popover to the hydrated dialog, and fall back to the menu toggle whenever a restored link cannot receive focus.

  Migration: no required changes.

<!-- release-fragment: wiki-links -->
- `@yesid/tokens` (patch), `@yesid/ui` (patch), `@yesid/auth` (patch): Package READMEs link the public Architecture wiki for the doctrine, decisions, contract lifecycle and release procedure. Token descriptions state each role without history. Token values and CSS rules are unchanged.

  Migration: no required changes. A link to a file in `docs/` other than the product guide works at an earlier tag; the wiki holds the current text.
