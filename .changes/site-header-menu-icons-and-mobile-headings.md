---
"@yesid/ui": minor
---

Align `SiteHeader` menu icons, chevrons, mobile headings, and image-backed menu icons across all consumers:

- Add optional `iconSrc?: string` to `SiteHeaderMenuItem` for rendering site favicons or custom SVG assets in the menu icon slot, with automatic fallback to `icon` or the metro stop when loading fails.
- Render mobile collapsible menu group chevrons with `@lucide/svelte` `ChevronDown` (matching `DateRangePicker`, `NetworkPicker`, and `Combobox`).
- Give `.menu-group-heading` uniform monospace eyebrow styling and inherit `text-transform` and `letter-spacing` inside `.menu-group-toggle` so mobile collapsible and non-collapsible group headings match identically.
- Default `.menu-item .menu-icon` to `var(--primary)` with `object-fit: contain` so every consumer (`yesid.dev`, `Transit`, `yesid.login`) shares uniform brand-colored menu icons while full-color image icons keep their own colors.
