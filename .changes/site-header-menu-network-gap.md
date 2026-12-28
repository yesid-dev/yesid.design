---
"@yesid/ui": minor
---

Fix three `SiteHeader` menu issues:

- Start the open menu overlay `1rem` below the pill when a compact `network` switcher folds away instead of keeping the collapsed network row's clearance as dead space above the menu.
- Align four-group menus on a real CSS Grid (two balanced columns from `768px`, one four-column row from `1280px`) with the shared grouped menu type and icon scale instead of ragged flex wrapping.
- Persist mobile collapsible category open/closed state in `localStorage` across menu reopens and page reloads, and add an optional `id` on `SiteHeaderMenuGroup` so state survives locale switches.
