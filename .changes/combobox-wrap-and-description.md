---
"@yesid/ui": minor
---

Select-only `Combobox` (`searchable={false}`) labels now wrap between words at narrow widths and 200% text instead of splitting a word across lines. The trigger label and the list option labels use `overflow-wrap: break-word`, so a single word wider than the field still breaks as a last resort instead of overflowing. Both field modes cap their start padding at `min(0.75rem, 12px)`, which leaves enlarged text more line room while the end padding keeps the chevron's 44px tap target. Nothing changes at 100% text.

`Combobox` takes an optional `describedBy` id in both modes and sets it as `aria-describedby` on the select-only trigger or the searchable input, including while the control is disabled, so a hint such as "Pick one line first." stays announced. Without it, or with a blank id, no attribute is rendered.

Space on a select-only trigger no longer closes the list it just opened when the button is still pressed or left active by a touch tap: the trigger now prevents the Space keyup click, since Space is handled on keydown.

No migration needed.
