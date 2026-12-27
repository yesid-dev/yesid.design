---
"@yesid/ui": minor
---

`@yesid/ui/base.css` sets `text-wrap: pretty` on `body`, so every text avoids a single word alone on its last line. Before, only headings had it. A `textarea` gets `text-wrap: stable`, so words already typed do not move. Both rules have zero specificity in `@layer base`.

Migration: no required changes. A product that already sets either rule itself can remove its copy. Text can break at different words, so refresh pictures that compare exact line breaks.
