---
"@yesid/ui": patch
"@yesid/motion": patch
---

Type-check cleanly in consumers that enable `noUncheckedIndexedAccess`. Both packages ship TypeScript source, so such a consumer type-checks it too and failed on index reads in `toc.ts`, `section-jump.ts`, `navigation.ts`, sheet detents, floating placement, section eligibility and `wordmarkHover`. Each read now has a guard or a narrowed type, behaviour for valid input is unchanged, and both packages now type-check with the flag so it cannot regress. No migration needed.
