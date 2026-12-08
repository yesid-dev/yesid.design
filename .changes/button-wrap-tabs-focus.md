---
"@yesid/ui": patch
---

`Button` with `wrap` renders its label in a `data-slot="button-label"` span. A text-only label breaks only between words (`overflow-wrap: break-word`), so a button in a column sized to its narrowest content keeps its words whole, and a single word wider than the button still breaks inside it as a last resort. With element children (an icon, a plate, spans) the span is `display: contents`, so they stay the button's own flex items as before. Buttons whose labels fit are unchanged.

`Tabs` triggers now show the kit's 2px focus ring (`--primary`, 2px offset) on keyboard focus, from the same base rule as `Button`. `outline-none` had left the outline style at `none`, so the ring never drew. Forced colours keep their system ring. The trigger box does not move.

No migration needed.
