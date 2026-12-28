# Changelog

## 0.78.0-rc.1

<!-- release-fragment: site-header-menu-network-gap -->
- `@yesid/ui` (minor): Fix three `SiteHeader` menu issues:

  - Start the open menu overlay `1rem` below the pill when a compact `network` switcher folds away instead of keeping the collapsed network row's clearance as dead space above the menu.
  - Align four-group menus on a real CSS Grid (two balanced columns from `768px`, one four-column row from `1280px`) with the shared grouped menu type and icon scale instead of ragged flex wrapping.
  - Persist mobile collapsible category open/closed state in `localStorage` across menu reopens and page reloads, and add an optional `id` on `SiteHeaderMenuGroup` so state survives locale switches.

<!-- release-fragment: text-wrap-everywhere -->
- `@yesid/ui` (minor): `@yesid/ui/base.css` sets `text-wrap: pretty` on `body`, so every text avoids a single word alone on its last line. Before, only headings had it. A `textarea` gets `text-wrap: stable`, so words already typed do not move. Both rules have zero specificity in `@layer base`.

  Migration: no required changes. A product that already sets either rule itself can remove its copy. Text can break at different words, so refresh pictures that compare exact line breaks.
