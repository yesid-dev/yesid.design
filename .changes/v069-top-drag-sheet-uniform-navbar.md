---
"@yesid/ui": minor
---

`SurfaceRail` and `AppFrame` allow the mobile controls sheet to drag all the way to the top of the
viewport (clearing only the top safe-area inset or `0.5rem`, painting above the sticky header while
remaining below the open site menu), raise the `tall` detent to `100dvh` clamped to the viewport
ceiling, and hold the user's chosen height continuously on controlled pointer release while keeping
fast flick snapping and keyboard detent stepping (`compact`, `mid`, `tall`).

`SiteHeader`, `NetworkPicker`, and `LanguageToggle` unify visual icon, vertical divider, and outer
pill spacing across every viewport width from `320px` to `1920px+`:
- Raise `.nav-collapsible` `max-width` from `300px` to `40rem` so multi-link navigation rows never
  overflow into the adjacent divider.
- Match `.product-brand-divider` height inside `.nav-pill` to `18px` so every navbar divider shares
  identical dimensions.
- Remove outer horizontal padding bloat on `.nav-pill-link` and desktop inline `NetworkPicker`
  (`--network-picker-padding-inline: 0px`), keeping `0.65em` when floating below the pill on compact
  widths.
- Optically balance trailing divider margins, pill trailing padding, and `LanguageToggle` side
  spacing (`--lang-toggle-padding-inline`) so icons and dividers space uniformly while keeping all
  `44x44px` tap targets non-overlapping and single-row `320px` fit intact.
