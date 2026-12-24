---
"@yesid/ui": patch
---

Collapsible sections decide their open state in one module that both the theme boot script and the Svelte sections run, so a section looks and reads the same before and after hydration whatever its header shape.

Migration: a site with a Content Security Policy that hardcodes the theme boot hash needs the new value from `@yesid/ui/boot.json`. Nothing else changes.
