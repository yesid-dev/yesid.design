---
"@yesid/ui": patch
---

`Switch` keeps its state chip on the first line of its label in a narrow container: the label now wraps between words beside the chip, and the chip drops below only when a single word cannot fit beside it. Single-line switches render as before. `TypedInfoCard` with `plain` and no `meta` now places its heading at the inline start instead of the inline end; with `meta`, and in card mode, the header is unchanged. No migration needed.
