---
"@yesid/ui": patch
---

`Select` caps its inline padding and chevron inset at their 100% values (`min(0.875rem, 14px)` start, `min(2.5rem, 40px)` end, chevron at `min(0.75rem, 12px)`), so 200% text keeps room for the chosen value. Nothing changes at 100% text, and the 44px minimum height stays.

`SegmentedChoice` (`variant="joined-grid"`) keeps each column at least as wide as the longest word in its labels (words split at spaces and after hyphens, where a line may break), measured in `ch` of the segment font plus the segment padding. When two such columns do not fit, it drops to one column instead of breaking the word. A word that is wider than the whole grid still breaks as a last resort. Grids whose words already fit keep their two equal columns.

No migration needed.
