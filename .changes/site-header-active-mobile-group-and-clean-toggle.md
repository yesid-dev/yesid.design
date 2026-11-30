---
"@yesid/ui": patch
---

Auto-expand a mobile collapsible `SiteHeader` group when it contains the current route (keeping inactive catalog groups closed), remove the underline from `.menu-group-toggle` headers while keeping the orange count badge and chevron on expanded groups, and render the left-to-right hand-drawn subline via inline `box-decoration-break: clone` so multi-line wrapped labels underline tightly underneath each line's own words.
