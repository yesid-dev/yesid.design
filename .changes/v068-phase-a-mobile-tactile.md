---
"@yesid/tokens": minor
"@yesid/ui": minor
---

`@yesid/tokens` tightens the mobile floor of `--space-page-x` from `clamp(1.5rem, 4vw, 5rem)` to
`clamp(0.75rem, 3.5vw, 5rem)` (`12px` minimum on phones, scaling cleanly across tablet and desktop)
so mobile cards gain horizontal width while preserving comfortable edge breathing room.

`SurfaceRail` and `AppFrame` upgrade the mobile controls sheet: wider mobile real estate
(`min(34rem, calc(100% - 0.75rem))`), taller height up to `88dvh`, a draggable and
keyboard-accessible top resize handle across `compact` (`42%`), `mid` (`68%`), and `tall` (`88%`)
detents (reusing `Sheet`'s detent/drag model, `prefers-reduced-motion` safe), zero downward box
shadow, a single top-right `X` close icon button (`44px` tap target, replacing the former
`AppFrame` text close button), and `showPill?: boolean`, `open` (`$bindable`), `onOpenChange`,
`detent` (`$bindable`), `ondetentchange`, `handleLabel`, plus imperative `openSheet()` /
`closeSheet()` so regular pages and `fullViewport` / map views share one unified controls sheet.

`ConstructionGround` fixes mobile scroll-reveal locking by ignoring focus and key events originating
inside portaled overlays (`dialog`, `listbox`, `menu`, `sheet`, `site-header`, `surface-rail`) or
interactive inputs, listening to `visualViewport` resize/scroll changes, and driving moving props
with GPU-composited `translate3d` and `will-change: transform, opacity` under
`prefers-reduced-motion: no-preference` while keeping `CLS = 0` and reduced-motion static.

`SiteHeader` replaces the monotonic scroll-position hide on compact `.nav-network` with smart
scroll-direction behavior: visible near the top of the page (`scrollY <= 48px`) and whenever focus
or an open picker (`[aria-expanded="true"]`) is inside `.nav-network`, revealing on any upward
scroll (`>= 6px`) and hiding cleanly on downward scroll (`scrollY > 64px` and accumulated downward
travel `>= 24px`) via GPU-composited `translate` and `opacity` transitions.

`Combobox` adds `overscroll-behavior: contain` on `.combobox-content` and `.combobox-viewport` so
scrolling inside an open listbox never chains to the page.

`@yesid/ui/brand` (and `@yesid/ui`) exports shared tactile action-bar primitives: `ActionBar`,
`ActionButton`, and `CopyButton` (matching `yesid.dev`'s physical surface bevel, leading icons,
tactile hover/press micro-interactions with zero hover halo, zero-width-jump `Copy -> Copied`
checkmark confirmation, polite `role="status"` announcements, auto-reset, and optional clipboard
fallback).

`Sheet.Content` standardizes the single top-right `X` close control (`data-slot="sheet-close"`)
with consistent positioning, `z-10`, `44px` tap target, and `closeLabel` across `side="bottom"`,
`side="center"`, and responsive `{ base: 'bottom', md: 'center' }`.
