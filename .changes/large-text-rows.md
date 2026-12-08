---
"@yesid/ui": patch
---

Searchable `Combobox` option labels and sublabels now wrap between words instead of being cut with an ellipsis, as select-only options already do, and every option row is at least the 44px tap target (`--size-tap-min`), including a short row without a sublabel.

`RoutePlate` keeps its 2.9em minimum width when its container sizes itself to its content: a fit-content chip, a table cell or a min-content grid column. A chip holding a plate no longer comes out too narrow and splits the word beside it, and a plate in a shrink-to-fit table cell keeps the floor. The plate still never grows wider than a narrower container.

`CheckboxRow` grows with a label that wraps at large text instead of overflowing a fixed-height row. Its items start at the top, and the checkbox square and the meta sit beside the label's first line however far the label wraps. A row a consumer centres keeps its box exactly centred. A one-line row keeps its 44px height and layout at 100% text.

No migration needed.
