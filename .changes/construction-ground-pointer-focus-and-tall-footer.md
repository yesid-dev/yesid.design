---
"@yesid/ui": patch
---

Fix two `ConstructionGround` edge cases:

- Skip synchronous focus-opening during pointer-initiated focus (`pointerdown`/`mousedown` through `pointerup`/`mouseup`/`pointercancel`/`blur`) so clicking a footer link while the ground is partway open or easing never snaps height before `mouseup` and drops the click, while preserving keyboard `Tab` and programmatic `.focus()` opening.
- Update `ConstructionGround` when an instant scroll jump skips completely over the `IntersectionObserver` proximity margin (such as `scrollTo(0, scrollHeight)` past a tall narrow-viewport footer or jumping back to top) while keeping off-screen upper-page scrolls free of forced layout reads.
