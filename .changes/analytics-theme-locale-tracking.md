---
"@yesid/analytics": minor
---

Automatically attach `theme` (`dark` | `light`, from `document.documentElement.dataset.theme`) and default `locale` (primary subtag of `document.documentElement.lang`, defaulting to allowlist `en` | `fr` | `es`) on every pageview and custom event, and emit a built-in `theme_switch` event whenever `document` fires `themechange` with a new theme (ignoring initial mount notifications from `theme.init()`).

Consumer values returned by `context()` still take precedence over document defaults, and declaring `locale` or `theme` in `preset.props` still overrides the built-in allowlist.

### Consumer migration notes

- **Plausible settings**: Register `theme` (and `locale` if not already registered) under Custom properties, and add `theme_switch` as a Custom Event goal on each site.
- **Custom event relays (`transit`)**: Any custom relay that enforces its own event or property allowlist in front of `relayAnalyticsEvent` must allow the `theme_switch` event name and the `theme` (`dark` | `light`) custom property.
- **Privacy policies & tests (`transit`, `yesid.dev`, `yesid.login`)**: Update Privacy Policy analytics descriptions to document the attached `theme` (and `locale` on `yesid.login`) property and `theme_switch` event, and update browser/E2E assertions that strictly compare `payload.p`.
