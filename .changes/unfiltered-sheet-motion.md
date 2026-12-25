---
"@yesid/ui": patch
---

`Sheet` and its backdrop slide and fade in and out without animating a `filter`. The step drew nothing, but WebKit on Linux can crash the page in the frame where an animated filter ends. Movement, opacity and timing are the same.

Migration: remove any local `enter` and `exit` keyframes that only drop the filter. `@yesid/ui/base.css` replaces the keyframes of `tw-animate-css`, so its `blur-in` and `blur-out` utilities no longer blur.
