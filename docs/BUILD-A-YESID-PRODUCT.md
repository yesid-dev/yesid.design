# Build a yesid product from a release

Checklist for adopting `yesid.design` in a SvelteKit product:

- [ ] Start from Bun, SvelteKit 3, TypeScript 6, Svelte 5, Vite 8 and Tailwind CSS v4.
- [ ] Pick one exact `yesid.design` release tag and pin every tarball URL to it in `package.json`.
- [ ] Load `@yesid/tokens/tokens.css`, Tailwind, `@yesid/ui/base.css`, `@source`, and `@yesid/tokens/fonts.css`.
- [ ] Import one shared UI initializer from both SvelteKit client and server `init` hooks.
- [ ] Choose `SiteRoot family="marketing" | "app"` and classify every route by page type and register.
- [ ] Apply the motion tiers and add a consumer-owned gate policy script (`lint:design`) in CI.
- [ ] Start analytics in the root layout and set `PUBLIC_PLAUSIBLE_DOMAIN` in production only.
- [ ] Run the app tests, typecheck, gates, and production build.

## 1. Prerequisites

Use Bun 1.3+, Node 22.17+, SvelteKit `>=3 <4`, TypeScript `>=6 <7`, Svelte `>=5.57.1 <6`,
Vite `>=8.0.12 <9`, `@sveltejs/vite-plugin-svelte >=7 <8`, and Tailwind CSS v4 via
`@tailwindcss/vite`. Confirm the app's own tests, typecheck and build pass before adding the
design packages. Gallery is workspace evidence, never product acceptance.

## 2. Install one exact release

Pick a reviewed release from the [releases page](https://github.com/yesid-dev/yesid.design/releases)
and list each tarball with the same tag in every URL:

```json
{
  "dependencies": {
    "@yesid/analytics": "https://github.com/yesid-dev/yesid.design/releases/download/vX.Y.Z/yesid-analytics-X.Y.Z.tgz",
    "@yesid/i18n-core": "https://github.com/yesid-dev/yesid.design/releases/download/vX.Y.Z/yesid-i18n-core-X.Y.Z.tgz",
    "@yesid/motion": "https://github.com/yesid-dev/yesid.design/releases/download/vX.Y.Z/yesid-motion-X.Y.Z.tgz",
    "@yesid/seo-kit": "https://github.com/yesid-dev/yesid.design/releases/download/vX.Y.Z/yesid-seo-kit-X.Y.Z.tgz",
    "@yesid/tokens": "https://github.com/yesid-dev/yesid.design/releases/download/vX.Y.Z/yesid-tokens-X.Y.Z.tgz",
    "@yesid/ui": "https://github.com/yesid-dev/yesid.design/releases/download/vX.Y.Z/yesid-ui-X.Y.Z.tgz",
    "satori": "0.33.5"
  },
  "devDependencies": {
    "@yesid/config": "https://github.com/yesid-dev/yesid.design/releases/download/vX.Y.Z/yesid-config-X.Y.Z.tgz",
    "@yesid/gates": "https://github.com/yesid-dev/yesid.design/releases/download/vX.Y.Z/yesid-gates-X.Y.Z.tgz"
  }
}
```

Run `bun install` so `bun.lock` pins each tarball's integrity hash. List sibling peer dependencies
explicitly (`@yesid/ui` peers on `@yesid/tokens`, `@yesid/motion`, and `@yesid/seo-kit`;
`@yesid/seo-kit` peers on `@yesid/tokens` and `satori`, pinned to `0.33.5`). Add `shiki >=4 <5`
only if importing `@yesid/seo-kit/highlight`. Verify tarballs with
`gh attestation verify <tarball> --repo yesid-dev/yesid.design` (see
[Releasing](https://yesid-dev.notion.site/4003e8630690814bbcabf891964d557c)).

## 3. Load the tokens and fonts

Import styles in this exact order in `src/app.css` (adjust `@source` relative to the stylesheet):

```css
@import '@yesid/tokens/tokens.css';
@import 'tailwindcss';
@import '@yesid/ui/base.css';
@source '../node_modules/@yesid/ui/src';
```

`@yesid/ui/base.css` imports `@yesid/tokens/theme.css` and `tw-animate-css`. Do not import
`tw-animate-css` again after it: the last `enter` and `exit` keyframes win, and its own ones animate a
filter that can crash WebKit on Linux. Import `@yesid/tokens/fonts.css` from the root layout; the
server hook in section 4 preloads only latin font faces. Dense products opt into the compact scale
with `data-density="compact"` on `<html>`.
To use `@custom-media` breakpoints (`--tablet-min`, `--desktop-min`, etc.) inside Svelte styles,
configure `@csstools/postcss-global-data` and `postcss-custom-media` pointing at
`fileURLToPath(import.meta.resolve('@yesid/tokens/tokens.css'))`. Place product overrides after
these imports without pasting or regenerating the theme.

## 4. Configure UI once per module graph at boot

Call `configureUi` before the first `@yesid/ui` component renders to register product-owned
Tailwind vocabulary. Base yesid classes work without configuration. `configureUi` is
single-assignment per ESM module graph: the first call returns `'initialized'`, equivalent repeats
return `'unchanged'`, conflicting repeats throw, and first `cn` use locks the empty default.
Never derive vocabulary from request, tenant, user, or locale state.

Create one shared initializer, for example `src/lib/ui-initialization.ts`:

```ts
import { configureUi, type ConfigureUiResult } from '@yesid/ui/cn';

export function initializeUi(): ConfigureUiResult {
  return configureUi({
    vocab: {
      text: ['console-label'],
      colors: ['metric-healthy', 'metric-warning'],
    },
  });
}
```

Import that initializer from both SvelteKit boot hooks (never a root layout script). In
`src/hooks.client.ts`:

```ts
import type { ClientInit } from '@sveltejs/kit/hooks';
import { initializeUi } from '#lib/ui-initialization.ts';

export const init: ClientInit = () => {
  initializeUi();
};
```

### Kit 3 config and source imports

Kit 3 refuses `svelte.config.js`; export the Kit config from `kit.config.js` and pass it to
`sveltekit(kit)` in `vite.config.ts`. Select the deployment adapter your product uses (static
builds also export `prerender = true` in root `+layout.ts`). Use `boot.hash` from
`@yesid/ui/boot.json` in hash-mode CSP (plus `boot.announcementHash` if using `AnnouncementBanner`).

`kit.config.js`:

```js
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { projectRunes } from '@yesid/config/svelte/project-runes.js';
import boot from '@yesid/ui/boot.json' with { type: 'json' };

/** @type {import('@sveltejs/kit/vite').Config} */
export default {
  adapter: adapter(),
  preprocess: vitePreprocess(),
  compilerOptions: { runes: projectRunes(import.meta.dirname) },
  csp: {
    mode: 'hash',
    directives: {
      'default-src': ['self'],
      'script-src': ['self', /** @type {`sha256-${string}`} */ (boot.hash)],
      'connect-src': ['self', 'https://plausible.io'],
      'style-src': ['self', 'unsafe-inline'],
      'img-src': ['self', 'data:'],
      'font-src': ['self'],
      'object-src': ['none'],
      'base-uri': ['self'],
      'frame-ancestors': ['none'],
    },
  },
};
```

`vite.config.ts`:

```ts
import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import kit from './kit.config.js';

export default defineConfig({
  plugins: [tailwindcss(), sveltekit(kit)],
  ssr: { noExternal: ['@yesid/tokens', '@yesid/seo-kit', 'bits-ui', 'gsap'] },
});
```

Add `"imports": { "#lib/*": "./src/lib/*" }` to `package.json`. Kit 3 uses `#lib/*`, `$app/env`,
`$app/env/public`, `$app/state`, and `@sveltejs/kit/hooks`.

After `svelte-kit sync`, extend the generated config in `tsconfig.json`:

```json
{
  "extends": ["$app/tsconfig", "@yesid/config/tsconfig/svelte-kit.json"],
  "compilerOptions": { "rewriteRelativeImportExtensions": false },
  "include": ["src", "tests", "*.ts", "*.js"]
}
```

### One server hook: initialization, fonts, language and theme

Place `%yesid.themeBoot%` before `%sveltekit.head%` in `src/app.html` with `<html lang="%lang%">`.
The boot script restores the stored theme and origin-wide `sections-choice` before first paint
while keeping server-rendered sections readable without JavaScript or if startup stalls.

Add `src/lib/site.ts`:

```ts
export const locales = ['en', 'fr'] as const;
export type Locale = (typeof locales)[number];
export function localeFromPath(path: string): Locale {
  return path.split('/')[1] === 'fr' ? 'fr' : 'en';
}
export function localizeUrl(input: { href: string }, locale: string): string {
  const url = new URL(input.href);
  const path = url.pathname.replace(/^\/(en|fr)(?=\/|$)/, '');
  url.pathname = '/' + locale + (path || '/');
  return url.pathname + url.search + url.hash;
}
```

`src/hooks.server.ts` composes initialization, font preloading, `<html lang>`, and theme boot in
one `resolve` call (apply approved response headers from `@yesid/seo-kit/headers` around it for
dynamic deployments, and configure host headers for static assets):

```ts
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { injectThemeBoot } from '@yesid/ui/head';
import { preloadFont } from '@yesid/tokens/fonts';
import { initializeUi } from '#lib/ui-initialization.ts';
import { localeFromPath } from '#lib/site.ts';

export const init: ServerInit = () => { initializeUi(); };
export const handle: Handle = ({ event, resolve }) => {
  const locale = localeFromPath(event.url.pathname);
  return resolve(event, {
    preload: ({ type, path }) => type !== 'font' || preloadFont(path),
    transformPageChunk: ({ html }) => injectThemeBoot(html.replace('%lang%', locale)),
  });
};
```

### One persistent root layout: header, navigation and sections

Create `createNavigationLifecycle` once during root-layout initialization with Kit 3's
`beforeNavigate`, `onNavigate`, and `afterNavigate` hooks. Direct language switches keep an open
menu and refocus its link; eventless redirects close the menu and restore focus. Pass `family`
(`"marketing"` or `"app"`) on `SiteRoot` to set the product-wide default register for frames and
chrome. Supply translated app-local labels for every supported locale.

```svelte
<script lang="ts">
  import { page } from '$app/state';
  import { beforeNavigate, onNavigate, afterNavigate } from '$app/navigation';
  import { SiteRoot, SiteHeader, SiteFooter } from '@yesid/ui/layout';
  import { createNavigationLifecycle, SectionsToggle } from '@yesid/ui/brand';
  import { localeFromPath, locales, localizeUrl } from '#lib/site.ts';
  import '@yesid/tokens/fonts.css';
  import '../app.css';

  let { children } = $props();
  const locale = $derived(localeFromPath(page.url.pathname));
  const navigation = createNavigationLifecycle({ beforeNavigate, onNavigate, afterNavigate });
  const names = { en: 'English', fr: 'Français' };
  const home = $derived('/' + locale + '/');
  const links = $derived([{ href: home, label: 'Home', current: page.url.pathname === home }]);
  const labels = {
    openMenu: 'Open menu', closeMenu: 'Close menu', menu: 'Site menu', theme: 'Dark theme',
    menuFooter: '', skipToContent: 'Skip to content',
  };
  const sectionCopy = {
    collapse: 'Collapse sections', expand: 'Expand sections',
    collapseTitle: 'Collapse all content sections', expandTitle: 'Expand all content sections',
  };
</script>

<SiteRoot lang={locale}>
  <SiteHeader {navigation} {home} {links} menuItems={links} {labels}
    language={{ locale, locales, href: (next) => localizeUrl(page.url, next),
      label: 'Language', names, preserveState: true }}>
    {#snippet actions()}<SectionsToggle copy={sectionCopy} />{/snippet}
  </SiteHeader>
  <main id="main">{@render children()}</main>
  <SiteFooter edge="hazard" tagline="Example product" groups={[]}>
    {#snippet brand()}<a href={home}>Example product</a>{/snippet}
  </SiteFooter>
</SiteRoot>
```

For grouped menus, pass `menuGroups={[{ label, items }]}`. Keep both toggles in the navbar pill at
every width (D19), give the primary CTA `priority: 1`, and pass `ProductBrand` through the `brand`
snippets of `SiteHeader` and `SiteFooter` for a product identity ("yesid. | Product"):

```svelte
<script lang="ts">
  import { ProductBrand } from '@yesid/ui/brand';
  const home = '/';
</script>

<ProductBrand product="Login" href={home} houseHref="https://yesid.dev" />
```

A product whose name stands alone credits the house in its footer with one line under the name:

```svelte
<script lang="ts">
  import { MadeBy } from '@yesid/ui/brand';
  import { SiteFooter } from '@yesid/ui/layout';
  const groups = [{ label: 'Legal', links: [{ href: '/privacy', label: 'Privacy' }] }];
</script>

<SiteFooter tagline="What the product does" {groups}>
  {#snippet brand()}
    <a href="/">Product</a>
    <MadeBy locale="en" />
  {/snippet}
</SiteFooter>
```

Pass `SiteFooter edge="hazard"` for the yellow-and-black top strip, and pass `statusStart` only
with a real measured source, subject, and time. `SectionsToggle` appears whenever at least two
content `CollapsibleSection` instances are mounted and persists the visitor's bulk choice under
`sections-choice` in `localStorage` (note this in privacy/device-storage copy). Render `SeoHead`
from `@yesid/ui/head` once per route, and let `SiteRoot` repaint `link[rel="icon"]` with the
brand mark in `--primary`.

Read [the doctrine](https://yesid-dev.notion.site/4383e86306908173838ad3c3c75ad9c6) before composing pages and run its five-minute review.

## 5. Apply the motion policy

Read `node_modules/@yesid/motion/src/policy.ts` before adding animation. Guard scroll scrubs,
pointer translation, large scale changes, rotation, and ambient loops with
`shouldAnimate('motion-gated')`; small feedback in `safe-always` may still run under reduced motion.

```ts
import { shouldAnimate } from '@yesid/motion/policy';

if (shouldAnimate('motion-gated')) {
  startAmbientSequence();
}
```

Use `prefersReducedMotion` when rendering reduced-motion UI state:

```svelte
<script lang="ts">
  import { prefersReducedMotion } from '@yesid/motion/stores/reducedMotion';
</script>

{#if $prefersReducedMotion}
  <p>Motion reduced</p>
{/if}
```

`@yesid/ui/base.css` already loads `.tap-press` and `.tap-feedback`. Only products omitting
`base.css` import `@yesid/motion/tap-feedback.css` directly.

## 6. Run the brand gates as a lint script

Keep product-specific hexes, forbidden patterns, contrast pairs, and identities in
`tools/design-gates.ts`, then run `tools/lint-design.ts` as `"lint:design": "bun tools/lint-design.ts"`:

```ts
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import tokens from '@yesid/tokens/tokens.json' with { type: 'json' };
import {
  brandHexViolations,
  runContrastPairs,
  runIdentities,
  styleRegressionViolations,
} from '@yesid/gates';
import {
  PRODUCT_AA_PAIRS,
  PRODUCT_BRAND_HEXES,
  PRODUCT_FORBIDDEN,
  PRODUCT_IDENTITIES,
} from './design-gates.js';

const srcRoot = fileURLToPath(new URL('../src/', import.meta.url));
const generated = new Set([
  join(srcRoot, 'app.css'),
  join(srcRoot, '../tools/design-gates.ts'),
]);
const failures: string[] = [];

const brand = brandHexViolations({
  root: srcRoot,
  hexes: PRODUCT_BRAND_HEXES,
  allowlist: generated,
});
if (brand.fileCount === 0) failures.push(`No source files scanned: ${srcRoot}`);
for (const violation of brand.violations) failures.push(`Raw brand hex: ${violation}`);

for (const { reason, hits } of styleRegressionViolations({
  root: srcRoot,
  forbidden: PRODUCT_FORBIDDEN,
})) {
  if (hits.length > 0) failures.push(`${reason}: ${hits.join(', ')}`);
}

runContrastPairs(tokens, PRODUCT_AA_PAIRS).forEach(({ label, pass }, index) => {
  if (!pass) {
    const [, fg, bg] = PRODUCT_AA_PAIRS[index]!;
    failures.push(`${label}: color.${fg[0]}.${fg[1]}, color.${bg[0]}.${bg[1]}`);
  }
});
runIdentities(tokens, PRODUCT_IDENTITIES).forEach(({ label, pass }, index) => {
  if (!pass) {
    const [, a, b] = PRODUCT_IDENTITIES[index]!;
    failures.push(`${label}: color.${a[0]}.${a[1]}, color.${b[0]}.${b[1]}`);
  }
});

if (failures.length > 0) { console.error(failures.join('\n')); process.exit(1); }
```

Run `bun run lint:design`, `bun x vitest run`, `bun run check`, and `bun run build` in CI.

## 7. Test accessibility with the standard projects

Install `@playwright/test` and `@axe-core/playwright` alongside `@yesid/config` and use
`yesidProjects`, `expectAccessible`, `expectTapTargets`, and `expectNoHorizontalOverflow` from
`@yesid/config/playwright`:

```ts
// playwright.config.ts
import { defineConfig } from '@playwright/test';
import { yesidProjects } from '@yesid/config/playwright';

const baseURL = 'http://127.0.0.1:4173';

export default defineConfig({ use: { baseURL }, projects: yesidProjects(baseURL) });
```

```ts
// e2e/accessibility.spec.ts
import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoHorizontalOverflow, expectTapTargets } from '@yesid/config/playwright';
import { routes } from '../src/lib/routes';

test.describe('accessibility', { tag: '@theme' }, () => {
  for (const route of routes) {
    test(route, async ({ page }) => {
      await page.goto(route);
      await expectAccessible(page);
    });
  }
});

for (const route of routes) {
  test(`${route} keeps the skeleton, fits the viewport and sizes its targets`, async ({ page }) => {
    await page.goto(route);
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveAttribute('href', '#main');
    await expect(page.getByRole('banner')).toHaveCount(1);
    await expect(page.getByRole('main')).toHaveAttribute('id', 'main');
    await expect(page.getByRole('contentinfo')).toHaveCount(1); // 0 on a page without a footer
    await expectNoHorizontalOverflow(page);
    await expectTapTargets(page);
  });
}
```

Untagged tests run at phone (390x844), tablet (768x1024), and desktop (1440x900); `@theme` runs
once per theme; `@motion` runs with reduced motion. `expectAccessible` checks WCAG 2.2 AA, axe
best practice, and `label-content-name-mismatch`. `expectTapTargets` enforces `--size-tap-min`
(44px, 24px for a lone control in a row, sentence links exempt).

### The page skeleton

Every product renders the same landmark order:

```svelte
<SiteRoot lang={locale}>
  <SiteHeader … />  <!-- the skip link to #main, then the header: the banner -->
  <main id="main">{@render children()}</main>
  <SiteFooter … />  <!-- outside main, so it is the contentinfo landmark -->
</SiteRoot>
```

| The packages guarantee | The product owns |
| --- | --- |
| Focus ring, including forced-colors outline | Accessible names matching visible text |
| Menu dialog focus trap, Escape, and focus return | Product dialogs, charts, maps, and forms |
| `<html lang>` sync after navigation | Alt text, translated copy, CMS text, heading order |
| Reduced motion in header, sheets, and route crossfades | Reduced motion in product animations |
| Skip link, banner, and footer landmarks | `<main id="main">` and routes |
| Footer links 44px both ways, `Wordmark` 44px tall | Other control widths, injected search, actions, rail controls |
| Token-pair contrast (`@yesid/tokens`) | Any custom mixed colors |

## 8. Keep localization authority and copy in the product

Bind `@yesid/i18n-core` (`createLocaleRouting`, `createIntl`, `createCopy`) and
`createLocaleContext` from `@yesid/ui/state` once in the product's i18n module, and pass all
translated labels, empty states, and `StopLabel` prefixes from the caller. See the
[Combobox contract](../packages/ui/README.md#combobox) and
[StopLabel](../packages/ui/README.md#stoplabel) in `packages/ui/README.md`.

## 9. Measure

Start `@yesid/analytics` once in the root layout. Leave `PUBLIC_PLAUSIBLE_DOMAIN` unset outside
production so local, preview, and fork builds stay silent:

```svelte
<script lang="ts">
  import { onMount } from 'svelte';
  import * as env from '$app/env/public';
  import { createAnalytics, defineAnalyticsPreset } from '@yesid/analytics';

  const preset = defineAnalyticsPreset({ events: [] });
  const domain = 'PUBLIC_PLAUSIBLE_DOMAIN' in env &&
    typeof env.PUBLIC_PLAUSIBLE_DOMAIN === 'string' ? env.PUBLIC_PLAUSIBLE_DOMAIN : '';
  onMount(() => {
    createAnalytics(preset, { domain });
  });
</script>
```

To relay events through a same-origin endpoint instead of `https://plausible.io`, use
`relayAnalyticsEvent` from `@yesid/analytics/relay` (see
[analytics README](../packages/analytics/README.md#first-party-endpoint)) and remove
`https://plausible.io` from `connect-src`.

## 10. Bump and roll back deliberately

Changes flow one direction: edit in `yesid.design`, cut a release via
[Releasing](https://yesid-dev.notion.site/4003e8630690814bbcabf891964d557c), update every `@yesid/*` URL in the product's `package.json` to
the exact tag, run `bun install`, review `bun.lock`, and run the product's full checks. Roll back
by pointing every URL to an earlier reviewed release in its own PR. Never use version ranges or
patch installed files under `node_modules/@yesid`.

## Plain Svelte shell

A plain Vite/Svelte document-navigation app (like `yesid.login`) calls `configureUi({})` before
`mount`, calls `theme.init()` on mount, and passes no-op hook adapters to
`createNavigationLifecycle`:

```svelte
<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { SiteHeader, SiteFooter } from '@yesid/ui/layout';
  import { createNavigationLifecycle } from '@yesid/ui/brand';
  import { theme } from '@yesid/ui/state';
  import '@yesid/tokens/fonts.css';
  let { children, home, labels, language, groups, tagline }: {
    children: Snippet; home: string;
    labels: import('@yesid/ui/layout').SiteHeaderLabels;
    language: NonNullable<import('@yesid/ui/layout').SiteHeaderProps['language']>;
    groups: import('@yesid/ui/layout').SiteFooterGroup[]; tagline: string;
  } = $props();
  const navigation = createNavigationLifecycle({
    beforeNavigate() {}, onNavigate() {}, afterNavigate() {},
  });
  onMount(() => theme.init());
</script>
<SiteHeader {navigation} {home} {labels} language={{ ...language, reload: true }} links={[]} menuItems={[]} />
<main id="main">{@render children()}</main>
<SiteFooter edge="hazard" {groups} {tagline}>
  {#snippet brand()}<a href={home}>Example product</a>{/snippet}
</SiteFooter>
```

Import tokens, Tailwind, and `@yesid/ui/base.css` in order, then set body styles if not using
Tailwind font utilities:

```css
body { font-family: 'Inter Variable', sans-serif; background: var(--background); color: var(--foreground); }
```

## Page types, dividers and labelled fields

Classify every route by page type ([D20](https://yesid-dev.notion.site/40a3e863069081f09f37cd5b214eaeb7)):
editorial, listing, marketing, contact, dashboard, or task. Set `SiteRoot family="marketing" | "app"`
for the product default, declare `data-register`, and compose section dividers with `PageSections`
and `PageSection` ([D22](https://yesid-dev.notion.site/40a3e863069081f09f37cd5b214eaeb7)) rather than page
CSS. For native form labels, error summaries, and `--input` borders, follow the
[labelled field recipe](https://yesid-dev.notion.site/4383e86306908173838ad3c3c75ad9c6).
