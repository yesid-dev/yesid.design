---
"@yesid/ui": patch
---

`ActionBar` and `ArticleHeader` no longer move their parts while the page streams in. When a load painted them partly parsed, an action button stood alone in its row or its icon stood without its label, and both jumped when the rest arrived. In the header, the corner marks, the meta row, the actions and the controls did the same.

The action bar now appears once, complete and in its final place. The header's back link, title and subtitle still paint at once, and its other parts appear together. If the response is cut inside one of them, what arrived shows after 3 seconds.

Both elements gain a hidden last child. Migration: no required changes, unless your own CSS or tests count their children or use `:last-child` inside them.
