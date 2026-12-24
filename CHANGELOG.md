# Changelog

## 0.75.1

<!-- release-fragment: heading-text-wrap-pretty -->
- `@yesid/tokens` (patch), `@yesid/ui` (patch): Replace `text-wrap: balance` with `text-wrap: pretty` on left-aligned headings across `@yesid/ui` (`SectionCard`, reading `ArticleHeader`, reading `ListingFrame`, and `ReadingFrame`), set `:where(h1, h2, h3, h4, h5, h6) { text-wrap: pretty; }` in `@layer base` of `@yesid/ui/base.css` as the default for all consumers, and document reserving `text-wrap: balance` for centered display titles in `DESIGN.md` and `docs/DOCTRINE.md`.

  Migration: no required changes. Remove any consumer-local `text-wrap: balance` rules on left-aligned headings so the `@yesid/ui/base.css` `text-wrap: pretty` default takes effect; centered display titles can keep or add `text-balance` / `text-wrap: balance`.
