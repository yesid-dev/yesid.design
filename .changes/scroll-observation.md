---
"@yesid/motion": minor
"@yesid/ui": patch
---

Add `@yesid/motion/utils/scroll` (Experimental): `observeScrollReveal`, `scrollFrame`, `requestFrame`, `cancelFrame` and `observeSize`. `@yesid/ui` and `blueprintScrub` share it, so every scroll effect on a page runs in one animation frame.

- `blueprintScrub` also redraws when the page above it changes height, and completes the drawing when reduced motion turns on.

Migration: no required changes.
