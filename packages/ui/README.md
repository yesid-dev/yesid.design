# @yesid/ui

Source-shipped Svelte 5 primitives, brand components, page frames, site shell, charts, tables, and
shared state for yesid products. Products import individual subpaths so unused families stay out of
their bundle, and own all copy, policy, data, and routing (`MadeBy`, the fixed house credit line, is
the one exception). Primitives are owned code derived from
shadcn-svelte under MIT, with no CLI, registry, or external UI runtime.

## Subpaths

| Subpath | Exports |
| --- | --- |
| `@yesid/ui`, `@yesid/ui/cn` | `cn`, `configureUi`, `createCn`, `createTwMergeConfig`, `twMergeConfig`, helper types |
| `@yesid/ui/brand` | Brand atoms, controls, disclosures, navigation lifecycle, section jump, signage |
| `@yesid/ui/badge`, `button`, `card`, `collapsible`, `combobox`, `footer`, `input`, `scroll-area`, `separator`, `sheet`, `skeleton`, `switch`, `tabs`, `tooltip` | Svelte 5 primitives (internal `*Variants` helpers stay private; prop and variant types stay public) |
| `@yesid/ui/layout` | `SiteRoot`, `ProductFamily`, `provideProductFamily`, `productFamily`, `SiteHeader`, `SiteFooter`, `AnnouncementBanner`, `ErrorPage`, `PageSections`, `PageSection`, `ListingFrame`, `ListingRail`, `DetailFrame`, `ArticleHeader`, `ReadingFrame`, `AppFrame`, `DateRangePicker`, `NetworkPicker`, `Surface`, `Masthead`, `ControlsRail`, `DashboardGrid`, `SurfaceRail` |
| `@yesid/ui/state` | `theme`, `sections`, `desktop`, `clock`, `persisted`, `createLocaleContext` |
| `@yesid/ui/head` | `SeoHead`, `injectThemeBoot`, `injectAnnouncementBannerBoot` |
| `@yesid/ui/feedback` | `StateNotice` |
| `@yesid/ui/table` | `DataTable`, `ShowMore` |
| `@yesid/ui/chart` | `ChartFrame`, `ChartAxis`, `ChartBarSeries`, `ChartLineSeries`, `ChartLegend`, `DayStrip`, `HourGrid`, `RangeMark`, `ChartTooltip`, `ChartDetails`, `SeverityHourGrid` |
| `@yesid/ui/dashboard` | `LoadingSpinner`, `AbsentValue`, `EdgeState`, `CheckboxRow`, `RefreshButton`, `RightPanel`, `TypedInfoCard` |
| `@yesid/ui/reporting` | `FactList`, `FactRow`, `CiteBlock`, `splitCitationParts`, `MethodCard`, `ReportCard`, `ReportActionGroup`, `ReportPending`, `ReportPatience`, `ReportSkeleton`, `AboutFigures` |
| Stylesheets & metadata | `@yesid/ui/base.css`, `@yesid/ui/article-body.css`, `@yesid/ui/station-tabs.css`, `@yesid/ui/chart/severity-scale.css`, `@yesid/ui/boot.json` |

See the [API report](https://github.com/yesid-dev/yesid.design/blob/v0.78.0-rc.1/api-reports/ui.api.md)
for the complete generated surface and the
[product guide](https://github.com/yesid-dev/yesid.design/blob/v0.78.0-rc.1/docs/BUILD-A-YESID-PRODUCT.md)
for full SvelteKit 3 setup.

## Source scanning and UI configuration

Because `@yesid/ui` ships source, point Tailwind v4 `@source` at the installed package:

```css
@import '@yesid/tokens/tokens.css';
@import 'tailwindcss';
@import '@yesid/ui/base.css';
@source '../node_modules/@yesid/ui/src';
```

Register product-owned Tailwind class vocabulary once per ESM module graph before any component
renders using `configureUi` from `@yesid/ui/cn` (imported from both `hooks.client.ts` and
`hooks.server.ts`, never from a layout script):

```ts
import { configureUi, type ConfigureUiResult } from '@yesid/ui/cn';

const result: ConfigureUiResult = configureUi({
  vocab: { text: ['console-label'], colors: ['metric-healthy', 'metric-warning'] },
});
```

- First explicit call returns `'initialized'`; equivalent repeats (order-insensitive, deduplicated)
  return `'unchanged'`; conflicting repeats throw.
- First `cn` call locks the empty default. There is no reset API and no request-scoped config.
- Base yesid classes work with zero configuration.

## Motion policy

Decorative motion never loops endlessly (WCAG 2.2.2). `ErrorIllustration`, `StopLabel`,
`TerminalCursor`, and gradient `Separator` remain still. `StatusDot.pulse`,
`TerminalPanel.signal.live`, and `.led-pulse` are accepted for compatibility with no visual pulse.
`Skeleton` pulses twice, for four seconds, when `busy` is set or inside an `aria-busy="true"`
ancestor, then rests. It stays still under `prefers-reduced-motion: reduce`.

## Primitives

### Rendered-element ownership

`ButtonProps`, `BadgeProps`, and `ActionButtonProps` discriminate on `href`: `null` or `undefined`
renders a `<button>`/`<span>`, any string renders `<a>`, with element-accurate refs and attributes.

### Badge and Button

- **`Badge`** (`@yesid/ui/badge`): variants `default`, `destructive`, `outline`, `tag`,
  `tag-active`, `number`; sizes `default`, `xs`, `sm`.
- **`Button`** (`@yesid/ui/button`): variants `default`, `conversion` (yellow CTA, at most one per
  view), `outline`, `ghost`; sizes `default`, `sm`, `icon-tap` (44px), `cta-sm`, `cta`, `cta-lg`.
  `wrap` lets labels wrap over multiple lines while keeping minimum tap height. Inherits the shared
  2px solid orange focus outline with 2px offset (`CanvasText` in forced colors) and lifts 1px on
  CTA hover with no hover halo.

### Card

`@yesid/ui/card` exports `Card` and its `Root` alias. Static cards never react to hover or focus
([D21](https://yesid-dev.notion.site/40a3e863069081f09f37cd5b214eaeb7)).
Pass `interactive` only when the card is or contains a link or control: hover and keyboard focus
(`:has(:focus-visible)`) firm the border and lift 1px (no lift under reduced motion, no halo or
shadow in either theme).

- `edge="neutral"`: calm `--border` edge instead of `--border-brand`.
- `textSize="inherit"`: keeps page font size (16px+) instead of the default 14px `small`.
- `spread`: distributes spare vertical room between direct children in equal-height rows.

### Collapsible

`CollapsibleContent` (`@yesid/ui/collapsible`) force-mounts by default, marks closed content
`inert` and `aria-hidden`, and animates grid rows and opacity with `--duration-slow` (instant under
reduced motion).
`CollapsibleTrigger` with a `child` snippet leaves the child's `data-slot` alone; select any trigger
with `[data-collapsible-trigger]`.

### Combobox

`@yesid/ui/combobox` exports `Combobox` (`data-slot="combobox"`), `ComboboxOption`, `ComboboxProps`,
`ComboboxNonClearableProps`, and `ComboboxSelectOnlyProps`.

- Bindable `value?: string | null` and `open`, with `onValueChange`, `onOpenChange`, and
  `onOpenChangeComplete`. Preserves 44px tap targets via `--size-tap-min`.
- `clearable` defaults to `true` (`clearLabel` required). Pass `clearable={false}` for a required
  choice that never commits `null` (`clearLabel` optional).
- Pass `searchable={false}` for a fixed listbox opened from a labelled button with type-ahead,
  arrow navigation, Enter/Space selection, and Escape dismissal. Its label wraps between words;
  only a word wider than the field breaks.
- `describedBy` takes the id of a hint element and sets it as `aria-describedby` on the input or
  select-only trigger, also while disabled.
- Callers supply all labels, folded search haystacks, `fold`, and localized copy.

### Input family

`@yesid/ui/input` exports `Input`, `Textarea`, `Select`, and `Field` sharing 44px minimum tap
height, `--card` surface, `--input` border, 2px `--ring` focus outline, optional clear control, and
inline invalid styling. All labels and validation copy stay caller-owned. For native form markup
patterns, see the
[labelled field recipe](https://yesid-dev.notion.site/4383e86306908173838ad3c3c75ad9c6).

### Separator

`@yesid/ui/separator` discriminates on `variant`:

- `default`: delegates to bits-ui (`child`, `children`, `decorative`).
- `hazard`, `gradient`: native wrapper divs with `maxWidth` and optional station labels.
- `dimension`: horizontal drafting dimension line in `--primary` at 70% with end ticks and 80px
  scale ticks (`aria-hidden="true"`, needs `base.css`).
- `hand-drawn`: 8px decorative orange SVG pen stroke with `non-scaling-stroke` (`aria-hidden="true"`,
  needs `base.css`). Between page sections, prefer `PageSections divider="hand-drawn"`.

### Sheet and Skeleton

- **`Sheet`** (`@yesid/ui/sheet`): `Root`, `Trigger`, `Close`, `Portal`, `Content`, `Overlay`,
  `Header`, `Body`, `Footer`, `Title`, `Description`. `closeLabel` is required unless
  `showCloseButton={false}`. `side` accepts `'bottom'` (default), `'right'`, `'center'`, or
  responsive `{ base, md }` (CSS-driven before hydration). Set `--sheet-center-width` to widen
  centered sheets (default `40rem`).
  - **Draggable detents** (`side="bottom"`): pass `detents` (at least 2 ascending `{ id, size, label }`
    stops in `px` or `%`), `handleLabel`, `bind:detent`, and optional `ondetentchange`. Pass
    `modal={false}` to keep the page interactive behind the sheet. Interactive controls, scrollers,
    and `[data-sheet-no-drag]` do not initiate drags.
- **`Skeleton`** (`@yesid/ui/skeleton`): decorative (`aria-hidden="true"`), `--skeleton` fill,
  pulses twice with `busy` or an `aria-busy="true"` ancestor.

### Switch, Tabs, Scroll Area, Tooltip and Popover

- **`Switch`** (`@yesid/ui/switch`): requires localized `label` and `stateLabels: { on, off }`;
  supports `bind:checked`, `onCheckedChange`, and `disabled`.
- **`Tabs`** (`@yesid/ui/tabs`): standard tabs plus `Tabs.List variant="station"` paired with
  `@yesid/ui/station-tabs.css` (also usable directly on `<nav class="station-tabs"><a class="station-tab">`).
  Customize via `--station-tab-active-weight`, `--station-tab-ink`, and
  `--station-tab-hover-rule-color`.
- **`ScrollArea`** (`@yesid/ui/scroll-area`): shared Root, viewport binding, axes, scrollbars, and
  thumb.
- **`Tooltip` and `Popover`** (`@yesid/ui/tooltip`): `Tooltip` takes `content`, a `trigger` snippet
  spreading `{ props }`, and optional `aria-describedby` merged while open; opens on focus or 400ms
  hover, supports keyboard scrolling on overflowing hints, and dismisses on Escape. `Popover`
  provides interactive click/keyboard floating panels with viewport clamping.

## Brand components (`@yesid/ui/brand`)

Import brand components directly from `@yesid/ui/brand`.

### Tactile action bar (`ActionBar`, `ActionButton`, `CopyButton`)

`ActionBar` renders a named `role="group"` (`layout="wrap"` or `"even-mobile"`). `ActionButton`
renders a 44px button or anchor with card bevel, tactile lift/press, no hover halo, and
`tone="default" | "confirmed" | "accent"`. `CopyButton` composes `ActionButton` with zero-width-jump
copied confirmation, polite `role="status"` announcement, auto-reset (`resetMs`, default `2000`),
and optional clipboard-denied fallback textarea.

### AnswerLead and Stamp

`AnswerLead` pairs a display figure (`value`, or `value={null}` with an `absent` snippet) with its
localized `sentence` in reading order, optional `comparison`, metadata, and actions. `layout="fit"`
sits the figure beside the sentence whenever it fits and scales oversized figures to one line
without horizontal overflow (`[data-slot="answer-fit-measure"]` marks the measuring box).
`Stamp` renders `kind="record" | "live"` with a localized `label`, optional live elapsed age via
`updatedAt` + `agoLabel` (backed by shared `clock`), `late` ring, or `paused` mark.

### CollapsibleSection, SectionsToggle, and Section jump

- **`CollapsibleSection`**: heading-only toggle (body clicks and text selection never collapse it),
  optional unclamped `summary` snippet, `subtitle`, `index`/`icon`/`headerActions`, `anchor`
  (`data-toc`), `permalink` + `permalinkLabel`, `edge="brand" | "neutral"`, `edgeWeight="heavy" |
  "regular" | "thin"`, `textSize="small" | "inherit"`, `firstVisitClosed`, `openSignal`, and
  `independent` (for filter/tool panels excluded from bulk actions). Call `openSection(anchor, root?)`
  to open a mounted section programmatically.
- **`SectionsToggle`**: single Collapse all / Expand all button for pages with at least two content
  `CollapsibleSection` mounts
  ([D15](https://yesid-dev.notion.site/40a3e863069081f09f37cd5b214eaeb7)).
  Persists `'collapsed' | 'expanded'` in origin-local `localStorage` under `sections-choice`; first
  visit starts expanded except `firstVisitClosed` sections; active collapsed state turns orange
  with `activeEffect="glow"` (default).
- **`TocNav`, `TocPill`, `TocBadge`, `createSectionJump`, `useSectionJump`**: desktop contents card
  and mobile drawer pill (stacks 8px above `SurfaceRail` pill below 1024px) driven by one
  `useSectionJump(afterNavigate)` controller. `jump(id)` opens target and enclosing sections,
  settles layout, and lands at 25% of viewport height (instant under reduced motion). Pass
  `counter={false}` to hide `SEC n / total`.
- **`HeadingPermalink`**: `#` anchor link beside headings (`target`, required localized `label`),
  revealed on heading hover or keyboard focus with complete server-side `aria-labelledby`.

### Signage, status, and controls

- **`Wordmark`**, **`ThemeToggle`** (`role="switch"` signal lamp bound to `theme`), and
  **`LanguageToggle`** (signpost link ordered by `LANGUAGE_ORDER = ['en', 'fr', 'es']`, required
  localized `names`, French no-break space before colon, `preserveState` / `reload`).
- **`ProductBrand` (Experimental)**: house `Wordmark`, 2px divider, and product name link
  ("yesid. | Product") for `SiteHeader` and `SiteFooter` `brand` snippets, with optional
  `houseStyle`, `productStyle`, and `dividerStyle`.
- **`MadeBy` (Experimental)**: the house credit line for a product's footer, "Made by yesid.dev" or
  "Fait par yesid.dev" (`locale="en" | "fr"`). Opt-in: place it under the product's name in
  `SiteFooter`'s `brand` snippet. The words live in the package so every product says them the same
  way. The link sends the referrer, so yesid.dev can see which product a visit came from; the page's
  referrer policy still decides how much is sent.
- **`RailTitle` (Experimental)**: sticky rotated section heading on the left or right rail from
  1024px (horizontal below 1024px;
  [D23](https://yesid-dev.notion.site/40a3e863069081f09f37cd5b214eaeb7)).
  Auto-fits scrollport height down to a 12px horizontal fallback; pass `clipAtHeader={false}` for
  unclipped scroll departure or `decorative` beside a separate `h1`.
- **`FilterGroup`**, **`FilterSection`**, **`FilterSummary`**, **`filterCountText`**,
  **`SearchInput`**: listing filter controls with consistent filled orange selection, localized
  `Intl.NumberFormat` plural counts, and 2px focus rings.
- **`SegmentedChoice`** (radio-group semantics, `variant="joined-grid" | "fit-row"`,
  `--segmented-choice-font`, `--segmented-choice-min-column`) and **`ToggleChip`** (controlled `aria-pressed` pill).
- **`StatusDot`**, **`StatusMark`** (`early`, `on_time`, `late`, `unknown`), **`statusGlyph`**,
  **`statusGlyphSvg`**, **`RoutePlate`** (`size="lg"`, `scheduleOnly`), **`MetricDisplay`**
  (`tone="accent" | "reading"`, `labelRole="metric" | "reading"`, `layout="stacked" | "phone-row"`),
  **`SectionHeading`** (`size="display" | "title"`, `flush`, `--section-heading-title-size`),
  **`SectionIcon`**, **`SectionLabel`**, **`CornerMarks`**, **`ChevronToggle`**, **`SliderButton`**,
  and **`TerminalCursor`**.

### StopLabel

Supports an optional label and heading element and defaults `prefix` to `ARRÊT`. Consumers pass the
resolved localized prefix.

### TerminalPanel and CodeBlock

`TerminalPanel` renders a terminal title bar (`title`, `tag`, `status`, `actions`), rule
(`hazard`, `dimension`, or `line` for a single solid yellow rule), body (`noPadding`), and optional
`footer`. Draws a status lamp only when the caller passes verified `signal={{ color, label }}`.
`CodeBlock` wraps highlighted server output (`@yesid/seo-kit/highlight`) in `TerminalPanel` with
keyboard-scrollable `<pre tabindex="0">` and optional localized `copy` button.

### ConstructionProps, ConstructionGround, and ConstructionFloodlight

`ConstructionGround` wraps `ConstructionProps` directly above `SiteFooter`, reserving static height
from first paint (`--size-construction-ground` 240px desktop / 100px compact) with scroll-driven
0-to-1 reveal (`--ground-progress`, instant under reduced motion and SSR). Pass `fixtures` for
stationary pieces such as `ConstructionFloodlight` and reserve height above the ground with
`--construction-ground-headroom`. Use raw `ConstructionProps` directly for fixed-height or
always-visible artwork (`layout="spread" | "around-fixture"`).
On a shorter ground, such as a wide but short screen, set `--construction-scale` (default 1) together
with the ground's height, so the artwork fits instead of being clipped. The height is
`--construction-ground-height` for `ConstructionGround`, or your own container's `height` around raw
`ConstructionProps`.

## Layout and page frames (`@yesid/ui/layout`)

### SiteRoot and Product family

`SiteRoot` initializes `theme` (including repainting `link[rel="icon"]` in `--primary`) and keeps
`<html lang>` current across client navigation.

- **`family?: 'marketing' | 'app'`** sets the product-wide default register for descendant frames
  and chrome (`PageSections`, `DetailFrame`, `ListingFrame`, `ReadingFrame`, `ArticleHeader`,
  `SiteFooter`) and syncs `<html data-family>` for chrome font tokens (`--segmented-choice-font`,
  `--data-table-header-font`, `--site-footer-tagline-font`).
- `PageSections`, `DetailFrame`, `ListingFrame`, and `ReadingFrame` accept `family` to override a
  subtree; `@yesid/ui/layout` also exports `ProductFamily`, `provideProductFamily`, and
  `productFamily`. Explicit per-component props always take precedence.

### SiteHeader, SiteFooter, AnnouncementBanner, and ErrorPage

- **`SiteHeader`**: floating pill header and full-screen bits-ui Dialog menu (native HTML popover
  before hydration / without JS). Keeps `ThemeToggle` and `LanguageToggle` in the pill at every
  width (D19); links fold into the menu by `priority` (configurable via `linkTiers`). Supports
  `brand`, `search`, `network`, and `actions` snippets, `menuItems` or responsive `menuGroups`
  (with `mobileCollapse`), and `--site-header-inset-end`. Wire `navigation` from a single root-layout
  `createNavigationLifecycle({ beforeNavigate, onNavigate, afterNavigate })` call (Kit 3 hooks).
- **`SiteFooter`**: top edge (`edge="hazard" | "street" | "none"`), `brand`, `tagline`, labelled
  link `groups`, optional verified `statusStart`, balanced desktop row layout, and `data-in-view`.
- **`AnnouncementBanner`**: theme-invariant yellow signage with black ink above `SiteHeader`,
  per-ID origin dismissal, and pre-paint head helper `injectAnnouncementBannerBoot` +
  `boot.announcementHash`.
- **`ErrorPage`**: error body with optional `label`, `tape` (`true | false | "dimension"`),
  `illustration` (`'large-first' | 'small-after' | 'none'`), `suggestions`, and `statusNote`.

### PageSections and PageSection

Places the page divider (`divider="dimension" | "hand-drawn" | "hazard"`, `stroke="segmented" |
"continuous"`, ink `--page-boundary-color`) between registered sections and never before the footer
([D22](https://yesid-dev.notion.site/40a3e863069081f09f37cd5b214eaeb7)).
Automatically suppresses duplicate kit edge rules (`data-edge-rule`) inside registered sections.

### ListingFrame, ListingRail, DetailFrame, ArticleHeader, and ReadingFrame

- **`ListingFrame`** and **`ListingRail`**: listing layout (`presentation="expressive" | "reading"`,
  `rule="hazard" | "dimension" | "line"`) with sticky desktop rail, mobile Filters drawer,
  `clipAtHeader`, and visually hidden `role="status"` `resultCountText`. `ListingRail` exposes the
  standalone rotated title rail (semantic `h1`-`h6` or `decorative`).
- **`DetailFrame`** and **`ArticleHeader`**: editorial and record page grid (`header`, `toolbar`,
  `left`/`rail`, `summary`, `children`, `right`, `after`, `measure="story"`, `rule`, `toc` with
  `useSectionJump`). `ArticleHeader` supports `presentation="expressive" | "reading"`, compact
  header spacing, whole-word `highlight` via `Intl.Segmenter`, and built-in hand-drawn bottom edge.
- **`ReadingFrame` (Experimental)**: calm 65-70ch (`--reading-measure`) prose frame for legal and
  long reading pages with validated ISO `updated`, ASCII-slug `sections` + `contentsLabel`, and
  `contentsRule="line" | "hand-drawn"`.

### AppFrame and data-page chrome

`AppFrame` owns `<main id="main">`, sticky header + optional `controls` row (`bind:chromeHeight`,
`--app-frame-chrome-height`, `--chrome-offset`), start-side `controlsRail` and end-side `evidence`
`SurfaceRail` columns (bottom sheets below 64rem), and `fullViewport` mode. Paired with
`DateRangePicker`, `NetworkPicker`, `Surface`, `Masthead` (optional `kicker`, `dot`, `tape`),
`ControlsRail`, `DashboardGrid`, and `SurfaceRail`.

### While the HTML streams

`SiteHeader`'s pill, `SiteFooter`, what follows `AppFrame`'s main area, and `ActionBar` stay
invisible until the browser has parsed all of them, so nothing in them moves as the rest arrives.
`ArticleHeader` paints its back link, title and subtitle at once and holds only its other parts.
None of them waits longer than 3 seconds, so a response cut inside one still shows what arrived.

## Table, Feedback, Chart, Dashboard, and Reporting

- **`@yesid/ui/table`**: `DataTable` (required `caption`, `align`, `numeric`, `font: 'mono' | 'body'`,
  `rowHeader`, `rowAlign`, controlled sorting, `pageSize` pagination, `loading` skeleton rows,
  `responsive` `'stack' | 'scroll' | 'rows'` with `initialScroll: 'end'`, keyboard-scrollable
  overflow region with edge fades, `--data-table-header-font`) and `ShowMore`.
- **`@yesid/ui/feedback`**: `StateNotice` (`tone="neutral" | "positive" | "warning" | "error"`,
  `presentation="responsive" | "silo" | "card" | "frameless" | "pill" | "row"`).
- **`@yesid/ui/chart`**: `ChartFrame` (with `loading` skeleton), `ChartAxis`, `ChartBarSeries`,
  `ChartLineSeries` (`reference`), `ChartLegend`, `DayStrip`, `HourGrid` (`initialScroll="end"`,
  edge fades), `SeverityHourGrid` (with `@yesid/ui/chart/severity-scale.css`), `RangeMark`,
  `ChartTooltip`, and `ChartDetails`.
- **`@yesid/ui/dashboard`**: `LoadingSpinner`, `AbsentValue`, `EdgeState`, `CheckboxRow`,
  `RefreshButton`, `RightPanel`, and `TypedInfoCard`.
- **`@yesid/ui/reporting`**: `ReportCard`, `ReportActionGroup`, `CiteBlock` (`splitCitationParts`),
  `FactList`, `FactRow`, `MethodCard`, `ReportPending`, `ReportPatience`, `ReportSkeleton`, and
  `AboutFigures`.

## Shared state (`@yesid/ui/state`) and Head (`@yesid/ui/head`)

- **`theme`**: `current`, `isDark`, `set`, `toggle`, `init` (dark default, ignores system
  preference, persists `theme`, sets `data-theme`, `theme-color`, brand favicon, fires `themechange`).
- **`sections`**: `count`, `allCollapsed`, `collapseAll`, `expandAll`, `toggle` (D15).
- **`desktop`**: Svelte `MediaQuery` at 1024px (`false` in SSR).
- **`clock`**: shared wall clock ticking every 1s while subscribed (30s reduced motion, paused when
  hidden) with `noteServerEpochMs` and `serverNowContinuousMs`.
- **`createLocaleContext<Locale>(fallback)`**: app locale context (`Symbol.for('@yesid/ui/locale')`).
- **`persisted(key, initial)`**: tab-scoped `sessionStorage` state under `persisted:<key>` for
  `LocaleFree` values.
- **`SeoHead`**: meta, Open Graph, Twitter, canonical/alternates, JSON-LD `@graph`, and
  `resolveShareCopy` integration (see
  [SEO kit README](https://github.com/yesid-dev/yesid.design/blob/v0.78.0-rc.1/packages/seo-kit/README.md#content-derived-descriptions-and-share-cards)).
- **`injectThemeBoot(html)`** and **`injectAnnouncementBannerBoot(html, id)`**: inject pre-paint
  head scripts whose SHA-256 CSP hashes ship in `@yesid/ui/boot.json`. After changing the script or a
  module it inlines (`footer-balance.ts`, `section-state.ts`), run `bun tools/build-boot.ts`.

## Stylesheets

All stylesheets are opt-in:

- **`@yesid/ui/base.css`**: resets, zero-specificity `@layer base` `text-wrap: pretty` on `body` and headings (inherited by every text, overridable by utilities or component CSS) with `stable` on `textarea`, dark variant, 2px orange focus ring (forced-colors safe),
  orange underlined text links (`text-link` helper for classed links), `.label-reading` and
  `.label-station`, `.glass-chrome`, `.terminal-*` / `.syn-*`, `.dimension-line` / `.hand-drawn-line`,
  `.chrome-clearance` (`scroll-padding-top` / `scroll-padding-bottom`), the bottom dock that stacks
  `SurfaceRail` and `TocPill` pills, View Transitions crossfade,
  `tw-animate-css` with the blur step of its `enter` and `exit` keyframes removed (the last keyframes
  win, so do not import `tw-animate-css` again after this file), and `@yesid/tokens/theme.css`.
- **`@yesid/ui/article-body.css`**: `.reading-detail`, `.article-body` (70ch prose column),
  `.reading-support`, and `.heading-anchor` (import after `base.css`; see
  [tokens README](https://github.com/yesid-dev/yesid.design/blob/v0.78.0-rc.1/packages/tokens/README.md)
  for custom-media setup).
- **`@yesid/ui/station-tabs.css`**: signage styling for `Tabs.List variant="station"` and native
  `<nav class="station-tabs">` links.
- **`@yesid/ui/chart/severity-scale.css`**: severity color ramp tokens for `SeverityHourGrid`.

## Develop

```sh
bun run --cwd packages/ui test
bun run --cwd packages/ui check
bun run api:check
```

Package tests and Gallery browser checks verify shared behavior; consumer products still run their
own tests, builds, and browser checks on adoption.
