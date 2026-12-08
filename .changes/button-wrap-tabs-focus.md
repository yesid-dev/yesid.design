---
"@yesid/ui": patch
---

`Button` with `wrap` now breaks its label only between words (`overflow-wrap: break-word` instead of `anywhere`), so a button in a column sized to its narrowest content keeps its words whole. A single word wider than the button still breaks as a last resort. Buttons whose labels fit are unchanged.

`Tabs` triggers now show the kit's 2px focus ring (`--ring`, 2px offset) on keyboard focus. `outline-none` had left the outline style at `none`, so the ring never drew. Forced colours keep their system ring. The trigger box does not move.

No migration needed.
