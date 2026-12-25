---
"@yesid/ui": minor
---

`Sheet` and its backdrop slide and fade in and out without animating a `filter`. The step drew nothing, but WebKit on Linux can crash the page in the frame where an animated filter ends. Movement, opacity and timing are the same.

`@yesid/ui/base.css` replaces the `enter` and `exit` keyframes of `tw-animate-css`, so its `blur-in`, `blur-in-*`, `blur-out` and `blur-out-*` utilities no longer blur.

Migration: remove any local `enter` and `exit` keyframes that only drop the filter. The last keyframes win, so importing `tw-animate-css` again after `base.css`, or declaring your own `enter` or `exit` in a later `@theme` block or stylesheet, brings back any filter they contain.
