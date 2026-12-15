# Deprecation policy

This policy applies to the public runtime, type and CSS
contracts of the nine released packages. Private Gallery code, test helpers,
and repository-only build internals are not public contracts unless a document
explicitly says otherwise.

## Lifecycle

### Experimental

An Experimental contract is labelled as such in its public documentation and
release notes. It is available for real use, but its shape is still being
validated. An incompatible experimental change waits for a minor release and
includes migration notes. A patch release does not silently reshape or remove
it.

### Stable

A public contract is Stable unless it is explicitly labelled Experimental or
Deprecated. Stable additions may ship compatibly. Incompatible changes enter
the Deprecated stage first; they do not appear without a migration path.

### Deprecated

A Deprecated contract remains functional and documented while consumers move
to its named replacement or migration. The release that starts deprecation
must include a release fragment, changelog entry, affected surface, replacement
path, and earliest eligible removal date.

Stable removal requires both of these gates:

1. at least 90 days have elapsed since the first published deprecation; and
2. the deprecated contract has remained available through at least one
   intervening minor release.

The deprecating minor does not count as the intervening minor. For example, a
contract deprecated in `v0.7.0` must still exist in `v0.8.0`; its earliest
version-eligible removal is `v0.9.0`, and only after the 90-day gate also passes.

## Compatibility rules

Patch releases never intentionally break a documented public contract. This
includes exports and export conditions, TypeScript declarations, Svelte props
and bindings, direct public assets, token names and meanings, and previously valid runtime behavior.

Fixing an implementation defect may change incorrect output, but the release
fragment must identify the corrected contract and the regression proof. If a
contract is unsafe enough that compatibility cannot be preserved, stop release
promotion, document the impact, and use an appropriately reviewed minor or
major transition. There is no hidden patch exception.

### Stored formats

Values that `@yesid/auth` writes and products store (password hashes, keyed digests, TOTP
secrets) are public contracts that outlive any release: a product's database still holds them
after it upgrades. They follow these rules on top of the ones above:

- A stored format is named in the value itself (`pbkdf2-sha256$...`, `kd1:...`). A change to the
  preferred algorithm or parameters adds a new name beside the old one; it never redefines an
  existing name.
- Every name a release verifies keeps verifying in every later release until its removal passes
  the Deprecated stage, and additionally until each consumer confirms that none of its stored
  values still use it (for passwords, after rehashing on sign-in through `needsRehash`, plus a
  forced reset or expiry for accounts that never sign in again).
- A change to the preferred format is a minor release with migration notes, and its fragment
  names the old and new format.
- Formats a product stored before adopting the package (the yesid.login and Pauso legacy
  digests) are read through explicitly named functions and follow the same removal rule.

Removal evidence belongs in the pull request: the original deprecation release,
dates, intervening minor, migration documentation, API report diff, and focused
consumer or clean-room verification.

## Active deprecations

None.

## Removals

### Owner-approved global click ripple removal (2026-12-15, post-v0.74.0)

The owner approved immediate removal of the global click ripple across the design system and
consumer sites, waiving normal removal gates:

- `@yesid/motion`: removed `./utils/globalRipple` (`initGlobalRipple`) and `./ripple.css`.
- `@yesid/tokens`: removed `--z-ripple` (`--z-index-ripple`).
- `@yesid/ui`: removed `data-ripple-exempt` from `ChartDetails` and `ChartTooltip`.

### Owner-approved consolidation (2026-12-01, post-v0.71.0 `1dd2c07f`)

The owner approved immediate retirement and repatriation of single-consumer, zero-consumer, and
redundant barrel surfaces across the workspace, waiving both normal removal gates for this
coordinated cleanup:

- **Single-consumer and domain-specific surfaces repatriated or retired:**
  - `@yesid/ui/blueprints` (26 blueprint SVG components and `BlueprintProps`), plus `BlueprintShell`
    and `ManifestoCanvas` from `@yesid/ui/brand` (repatriated to `yesid.dev`).
  - `@yesid/ui/map` (`MapFrame`, `MapLegend`, `MapMobileDock`, `MapCameraControls`,
    `MapStageOverlay`, `MapFilterGroup`, `MapHoverCard`, `placeMapLabels` and their prop/placement
    types; repatriated to `transit`).
  - `@yesid/ui/chart`: `StopLadder`, `BandBar`, and `placeFloatingSurface` (repatriated to
    `transit`).
  - `@yesid/analytics/vitals` (Web Vitals collector removed; keep cookieless Plausible tracking and
    first-party relay).
- **Shallow dashboard and reporting wrappers removed:**
  - `@yesid/ui/dashboard`: `ResourceBoundary`, `MaybeValue`, `LivePauseSwitch`, `SwitchRow`,
    `FreshnessStamp`, and `ScrollCue` (compose `EdgeState`, `AbsentValue`, `Switch`, `Stamp`, and
    native layout directly).
  - `@yesid/ui/reporting`: `ReportAnswer` (compose `AnswerLead` directly).
- **Unused motion actions and retired props/seams:**
  - `@yesid/motion`: `cardParallax` and `sectionGlow` (zero consumer usage).
  - `@yesid/ui/layout`: `Masthead.cornerMeta` snippet prop.
  - `@yesid/ui/brand`: `FilterGroup.selectedStyle="legacy"` (consistent filled orange selection is
    now the sole style) and `subscribeNavigation` on `createNavigationLifecycle` (Kit 3 hook-only
    lifecycle is the sole contract; see D16).
- **Barrel deduplication and internal variant encapsulation:**
  - `@yesid/ui` root no longer re-exports `@yesid/ui/brand` symbols (import brand components from
    `@yesid/ui/brand`; root exports `@yesid/ui/cn` utilities and types only).
  - Cross-barrel re-exports removed from `@yesid/ui/dashboard`, `@yesid/ui/reporting`,
    `@yesid/ui/chart`, and `@yesid/ui/input` (`SearchInput` stays on `@yesid/ui/brand`).
  - Primitive `*Variants` runtime `tv()` helpers (`buttonVariants`, `badgeVariants`,
    `tabsListVariants`, `sheetVariants`, etc.) are internal to each primitive; public component
    props and variant types stay exported.

### Historical removals and owner-approved behavior changes

Full release-by-release detail remains in `CHANGELOG.md` and Git history. Key milestones:

- **v0.71.0 (2026-11-30, owner gate waiver):** Removed zero-consumer exports `@yesid/ui/resizable`
  (`paneforge`), `ListingBody`, `Breadcrumb`, `StillMap`, and 13 unreferenced blueprints; removed
  previously deprecated `CornerMeta`, `MetroStation`, `SiteHeader.compactControls`,
  `SiteFooter.statusPrefix`, `SiteFooter.liveLabel`, `StatusMarkStatus` `'severe'`,
  `--shadow-glow-sm`, `--shadow-cta-hover`, `@yesid/config` `./tsconfig/base.json` and
  `./turbo/base.json`; removed Lenis (`@yesid/motion/utils/lenis`, `scrollChain`, `lenis.css`,
  `SiteRoot.smoothScroll`, `SiteRoot.scroller`, `data-lenis-prevent`).
- **v0.43.0 to v0.45.0 (2026-11-13 to 2026-11-15, owner rulings):** Orange underlined text links
  (Y-28); hover halo removal and identical light/dark card hover (D21); orange section-title hover;
  compact editorial `ArticleHeader` band; `SiteFooter` street/hazard top edge (D22); still
  decorative elements without pulsing lamps (Y-30, WCAG 2.2.2).
- **v0.33.0 to v0.35.0 (2026-11-03 to 2026-11-07, owner exceptions):** Replaced `QuietModeButton` /
  `quietMode` with `SectionsToggle` / `sections` and D15 origin-wide `sections-choice` (expanded
  first-visit default, optional `firstVisitClosed`); replaced low-level TOC helpers with
  `createSectionJump` / `useSectionJump`; moved `SiteHeader` onto `createNavigationLifecycle` with
  caller-owned copy and required `Sheet.Content` `closeLabel`; pruned unused primitive variants,
  `toggle`/`toggle-group`, Card sub-parts, `StickyPanel`, and unused helpers.
- **v0.24.0 to v0.28.0 (2026-10-28 to 2026-10-29, owner waivers):** Removed the adoption CLI and
  tar archive in favor of per-package release tarballs; removed `AnalyticsConsent` and consent
  subpaths; removed `sectionMagnet`, unused `@yesid/tokens` subpaths, `@yesid/seo-kit/satori`,
  and `DESKTOP_MIN_WIDTH`.
