# Gallery

A private SvelteKit app that renders `@yesid/tokens`, `@yesid/motion` and `@yesid/ui` from the
workspace and runs their unit and Playwright accessibility/behavior suites. It is never released,
and a passing Gallery run does not replace a product's own consumer checks.

Gallery runs SvelteKit 3 with TypeScript 6 and Vite 8 (`kit.config.js` passed to `sveltekit(kit)`,
`tsconfig.json` extending `$app/tsconfig`). Its persistent layout uses the hook-only
`createNavigationLifecycle`. Its coverage test fails when a public UI family or shared motion
action has no example.

## Commands

```sh
bun run --cwd apps/gallery dev
bun run --cwd apps/gallery test
bun run --cwd apps/gallery check
bun run browser:install
bun run test:browser
bun run test:browser:list
bun run --cwd apps/gallery test:browser:prebuilt
```

`GALLERY_BROWSER_PORT=4187 CI=1 bun run test:browser` selects an isolated port (PowerShell:
`$env:GALLERY_BROWSER_PORT="4187"; $env:CI="1"; bun run test:browser`). Server reuse is always off.

- `browser:install`: downloads Chromium once.
- `test:browser`: builds Gallery, then runs Playwright.
- `test:browser:prebuilt`: runs Playwright against an existing build (used by CI `browser-shards`).
- `test:browser:list`: lists the browser matrix without building.

Browser runs are pinned to Chromium, UTC, `en-CA` and reduced motion on the standard projects from
`@yesid/config/playwright` (`phone`, `tablet`, `desktop`, `reduced-motion`, `light`, `dark`), with
one worker and no retries.

## Fixture routes

Key route families rendered and verified by `tests/browser/*.spec.ts`:

- `/`: full catalogue of tokens, primitives, brand components and motion actions.
- Shell and navigation: `/site-header`, `/site-header-compact`, `/site-header-pill/[lang]`,
  `/site-header-wide/[lang]`, `/site-header-mixed`, `/product-brand/[lang]`,
  `/made-by/[lang]`, `/announcement-banner`, `/footer-first-paint`.
- Frames and reading: `/detail-frame`, `/article-header`, `/article-body`, `/listing-frame`,
  `/listing-rail`, `/reading-frame/[lang]`, `/reading-frame-fill`, `/reading-surfaces`,
  `/reading-record`, `/registers`, `/text-links`, `/labelled-field`, `/chrome-clearance`,
  `/dividers/[lang]`, `/page-sections`, `/rail-title/[lang]`, `/rail-title-fit`, `/masthead`,
  `/error-page`, `/error-page/[options]`.
- Data, charts and controls: `/app-frame`, `/data-page`, `/data-table-fonts`, `/density`,
  `/record-parts`, `/d1-record`, `/chart-parts`, `/day-strip-tiles`, `/live-controls`,
  `/loading-states`, `/phone-rows-and-scroll-edges`, `/combobox`, `/filter-group`, `/sections`,
  `/sheet`, `/station-tabs`, `/button-focus`, `/action-bar`, `/construction-ground/[lang]`.
