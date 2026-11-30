---
"@yesid/ui": patch
---

Keep `SiteHeader` mobile `mobileCollapse: 'collapsed'` groups closed initially (even when containing the active route), animate mobile disclosure panels smoothly via CSS grid-row and opacity transitions, refine menu hover states to match the design system's tinted surface and border grammar, and restore fixed-height GPU-composited `ConstructionGround` reveals with leading-edge rAF scroll coalescing for locked high FPS and zero footer layout shift.
