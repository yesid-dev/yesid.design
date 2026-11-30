---
"@yesid/ui": minor
---

Add native five-column mega-menu layout and optional mobile collapsible group disclosures to
`SiteHeader`:

- Five or more `menuGroups` now lay out systematically in a compact responsive grid from `768px` and
  a single equal-width five-column row from `1280px` (`max-inline-size: 84rem`) so long EN/FR/ES
  destination labels stay scannable without wrapping onto a second row.
- `SiteHeaderMenuGroup` accepts optional `mobileCollapse?: 'collapsed' | 'expanded'`, rendering an
  accessible `44px` disclosure toggle inside the group heading below `768px` (with `<details>` in
  the no-JS popover fallback) while auto-opening any collapsed group containing the `current` route
  and keeping every group open from `768px` upward.
