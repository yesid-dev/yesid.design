---
"@yesid/ui": patch
---

`ActionBar` and `ArticleHeader` no longer move their parts while the page streams in. When a load painted them partly parsed, an action button stood alone in its row or its icon stood without its label, and both jumped when the rest arrived. In the header, the corner marks, the meta row, the actions and the controls did the same. The action bar now appears once, complete. The header's back link, title and subtitle still paint at once, and its other parts wait for the whole header.

`SiteHeader`, `SiteFooter` and `AppFrame` already waited like this, but without an end: if the response was cut inside one of them, it stayed invisible for good. All five now wait for 3 seconds at most and then show what arrived. They no longer wait on paper.

Migration: no required changes. Each of the five ends with a hidden element, so check your own CSS or tests if they count the children of `ActionBar` or `ArticleHeader`, or use `:last-child` inside them.
