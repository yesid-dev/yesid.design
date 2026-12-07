---
"@yesid/ui": patch
---

Apply compact `SiteHeader` network-row clearance on the first streamed paint without waiting for `:root:has(...)` invalidation. `@yesid/ui/base.css` now also computes `--nav-extra-clearance` and `--nav-clearance` on `[data-slot='app-frame']` and `[data-slot='site-header']` when a populated `[data-slot='site-header-network']` is present, avoiding a 52px layout shift on `ArticleHeader` and other `--chrome-offset` consumers during streamed HTML loads. Settled values, `[data-network-below]` behaviour, and zero extra clearance without a network row are unchanged. No migration needed.

Rehearsal waived by the owner on 2026-12-07: the only API report change is the `base.css` asset hash (#460).
