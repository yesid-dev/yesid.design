---
"@yesid/ui": patch
"@yesid/auth": patch
---

Fix five defects.

- A closed `CollapsibleSection` with a `permalink` reports `aria-expanded="false"` on its button before hydration. The theme boot script changes, so read the new CSP `hash` from `@yesid/ui/boot.json`.
- Scroll reveals follow the newest crossing when the browser reports several at once, so `ConstructionGround` keeps up after a long task.
- `Skeleton` pulses twice (four seconds) and then rests.
- `Collapsible.Trigger` with a `child` snippet leaves the child's own `data-slot` in place. Select the trigger with `[data-collapsible-trigger]`.
- `redactAuthLogText` also masks URLs without a scheme, such as `/verify?token=...`, and addresses with a percent-encoded `@`.

Migration: a site with a Content Security Policy that hardcodes the theme boot hash needs the new value from `@yesid/ui/boot.json`. Code that selects `[data-slot="collapsible-trigger"]` on a trigger with a `child` snippet needs `[data-collapsible-trigger]`. Nothing else changes.
