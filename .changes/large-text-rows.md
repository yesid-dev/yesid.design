---
"@yesid/ui": patch
---

Searchable `Combobox` option labels and sublabels now wrap between words instead of being cut with an ellipsis, as select-only options already do, and every option row is at least the 44px tap target (`--size-tap-min`), including a short row without a sublabel.

`RoutePlate` keeps its 2.9em minimum width when a flex parent sizes itself to its content, so a fit-content chip holding a plate no longer comes out too narrow and splits the word beside it. The plate still never grows wider than a narrower container.

`CheckboxRow` grows with a label that wraps at large text instead of overflowing a fixed-height row. Rows stay 44px tall at 100% text.

No migration needed.
