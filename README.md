<div align="center">

# yesid.design

**Digital infrastructure that moves.**

The shared design system, Svelte 5 component library, quality gates, and sign-in security engine behind [yesid.dev](https://yesid.dev), [Transit](https://transit.yesid.dev), and [yesid.login](https://login.yesid.dev).

[![Release](https://img.shields.io/github/v/release/yesid-dev/yesid.design?style=flat-square&color=E07800&labelColor=141414)](https://github.com/yesid-dev/yesid.design/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-FFB627?style=flat-square&labelColor=141414)](LICENSE)
[![Svelte 5](https://img.shields.io/badge/Svelte-5-F5F5F0?style=flat-square&labelColor=141414)](https://svelte.dev)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-F5F5F0?style=flat-square&labelColor=141414)](https://tailwindcss.com)
[![Bun](https://img.shields.io/badge/Bun-1.4.5-F5F5F0?style=flat-square&labelColor=141414)](.bun-version)

[Doctrine](https://yesid-dev.notion.site/4383e86306908173838ad3c3c75ad9c6) · [Visual Spec](DESIGN.md) · [Product Guide](docs/BUILD-A-YESID-PRODUCT.md) · [Architecture Wiki](https://yesid-dev.notion.site/3923e86306908139bbe4e78931cb3dbc?v=4093e8630690805eb12d000c417f4660) · [Glossary](https://yesid-dev.notion.site/4383e863069081338ec7ea799547ce96) · [Changelog](CHANGELOG.md)

</div>

---

A SvelteKit or Vite/Svelte product built on `yesid.design` brings its own copy, routes, and product logic. The visual grammar, tokens, components, motion policy, and shared plumbing come from nine lockstep packages released directly through GitHub Releases.

## Four-color doctrine

Edge-to-edge, dark-first surfaces built on four deliberate colors with zero accidental tinting:

| Swatch | Role | Token | Value |
| --- | --- | --- | --- |
| ![#E07800](https://img.shields.io/badge/-%23E07800-E07800?style=flat-square) | **Safety orange** | `--primary` | Signage, focus rings, links, brand edges |
| ![#FFB627](https://img.shields.io/badge/-%23FFB627-FFB627?style=flat-square) | **Amber yellow** | `--accent` | Wayfinding, primary conversion CTA, hazard stripes |
| ![#F5F5F0](https://img.shields.io/badge/-%23F5F5F0-F5F5F0?style=flat-square) | **Reflective white** | `--foreground` | Primary ink on dark surfaces |
| ![#141414](https://img.shields.io/badge/-%23141414-141414?style=flat-square) | **Structural black** | `--background` | Dark-first canvas and terminal ground |

## How it flows

```mermaid
flowchart LR
  Tokens["packages/tokens/tokens.json"] --> Build["bun run tokens:build"]
  Build --> Packages["9 lockstep packages"]
  Packages --> Release["GitHub Release\n9 tarballs + provenance"]
  Release -->|"exact URL pins"| YesidDev["yesid.dev"]
  Release -->|"exact URL pins"| Transit["Transit"]
  Release -->|"exact URL pins"| YesidLogin["yesid.login"]
```

## Packages

| Package | What it owns |
| --- | --- |
| [`@yesid/tokens`](packages/tokens/README.md) | DTCG token source, generated CSS and Tailwind v4 theme, bundled Inter and JetBrains Mono |
| [`@yesid/ui`](packages/ui/README.md) | Svelte 5 primitives, brand signage, page frames, site shell, head boot, and shared state |
| [`@yesid/motion`](packages/motion/README.md) | Svelte motion actions, two-tier reduced-motion policy, and GSAP helpers |
| [`@yesid/gates`](packages/gates/README.md) | Policy-neutral brand, contrast, and token lint engines |
| [`@yesid/seo-kit`](packages/seo-kit/README.md) | JSON-LD, sitemap and robots, share cards, dynamic favicon mark, security headers, server-side highlighting |
| [`@yesid/analytics`](packages/analytics/README.md) | Cookieless Plausible pageviews, custom events, and same-origin relay |
| [`@yesid/i18n-core`](packages/i18n-core/README.md) | Framework-free locale routing, cached `Intl` formatting, and typed copy |
| [`@yesid/auth`](packages/auth/README.md) | WebCrypto sign-in security engine: TOTP, recovery and one-time codes, keyed digests, PBKDF2 + HIBP passwords, phones, IP buckets, log redaction, Turnstile, Telnyx |
| [`@yesid/config`](packages/config/README.md) | Shared TypeScript, Svelte runes, Playwright, and axe-core configuration |

> [`apps/gallery`](apps/gallery/README.md) is a private workbench that renders the workspace packages and owns the Chromium browser suite. It is never released.

## Documentation

| Read | For |
| --- | --- |
| [Doctrine](https://yesid-dev.notion.site/4383e86306908173838ad3c3c75ad9c6) | Brand identity, named signatures, surface registers, and the five-minute review |
| [DESIGN.md](DESIGN.md) | Generated visual language and token specification |
| [Product guide](docs/BUILD-A-YESID-PRODUCT.md) | Wiring a new product step by step |
| [Decisions](https://yesid-dev.notion.site/40a3e863069081f09f37cd5b214eaeb7) | Architectural decisions (`D1` to `D24`) and current limitations |
| [Architecture wiki](https://yesid-dev.notion.site/3923e86306908139bbe4e78931cb3dbc?v=4093e8630690805eb12d000c417f4660) | Public Notion reference for components, glossary, recipes, and release contracts |

The code, API reports (`api-reports/`), package READMEs and the product guide are the authority for interfaces. The public wiki owns doctrine, decisions and procedures; it opens without an account.

## Install

Packages are not published to npm. Every [GitHub Release](https://github.com/yesid-dev/yesid.design/releases) attaches nine immutable tarballs with build provenance attestations. Products pin the packages they use by exact URL, keeping the same version across every URL:

```text
https://github.com/yesid-dev/yesid.design/releases/download/vX.Y.Z/yesid-<package>-X.Y.Z.tgz
```

`bun install` records each tarball's integrity hash in `bun.lock`. `@yesid/ui` takes `@yesid/tokens`, `@yesid/motion`, and `@yesid/seo-kit` as same-release peer dependencies, and `@yesid/seo-kit` takes `@yesid/tokens`, so list those alongside it. See the [dependency block](docs/BUILD-A-YESID-PRODUCT.md#2-install-one-exact-release) for a full setup.

Upgrade or roll back by changing the tag and version in every URL and running `bun install`. Verify provenance on any downloaded tarball with:

```sh
gh attestation verify <tarball> --repo yesid-dev/yesid.design
```


## Develop

Requires Bun 1.4.5 ([`.bun-version`](.bun-version)) and Node 22.17 or newer ([`.nvmrc`](.nvmrc)):

```sh
git clone https://github.com/yesid-dev/yesid.design.git
cd yesid.design
bun install --frozen-lockfile
bun run check
bun run test
bun run build
bun run dev
```

- `bun run check`: API reports, TypeScript, and `svelte-check` across every workspace.
- `bun run test`: repository contract tests, package unit suites, and Gallery tests.
- `bun run dev`: serves the Gallery locally. For Playwright browser tests, run `bun run browser:install` once, then `bun run test:browser`.
- `bun run tokens:build`: regenerates `tokens.css`, `theme.css`, `src/surface.ts`, motion tokens, and `DESIGN.md` from `packages/tokens/tokens.json` (`bun run ci:tokens` fails on drift).

<details>
<summary><strong>Fast local feedback loop (<code>bun run test:changed</code>)</strong></summary>

Run `bun run test:changed` from the root on Windows or Linux after installing dependencies and Playwright browsers. It diffs against the merge base with `origin/main` plus staged, unstaged, and untracked files (fetch `main` to refresh).

Vitest follows affected module graphs; data, assets, and generators run their full owning suites; the browser map selects changed and related specs at phone and desktop viewports (unknown or shared paths run the full map there). Pass `--all` for full suites including theme and motion variants, or `--base HEAD` to check a small edit against the latest commit.

</details>

## Principles

1. **No app conditionals.** Nothing in a package branches on which product uses it. A difference that cannot be a prop with a default stays in the product.
2. **One direction.** Changes start here and reach products through releases. A product never patches installed package code; it upstreams the fix and takes the next release.
3. **Exact pins.** Each product pins one release tag, and every upgrade is a reviewed pull request in that product. No version ranges, no automatic sync.
4. **Promote at two consumers.** A component stays in its product until two products need the same contract, then moves into a package in its own release.

Products keep their copy, content, locale values, routes, analytics domain, CSP, gate policy, and deployment. [Decisions](https://yesid-dev.notion.site/40a3e863069081f09f37cd5b214eaeb7) records why the packages are shaped the way they are.

## Releases

All nine packages ship in lockstep under one version.

- [CHANGELOG.md](CHANGELOG.md): consumer-facing changes in the current release; each tag carries its own
- `api-reports/`: tracked public API and asset fingerprints for every package except `@yesid/config`
- [Releasing](https://yesid-dev.notion.site/4003e8630690814bbcabf891964d557c): cutting candidates, rehearsing on consumers, and promoting stable releases
- [Public API and lifecycle](https://yesid-dev.notion.site/40a3e863069081cd980ff34a51a2a372): API reports, change fragments, deprecation and stored formats

## Contributing

Read [CONTRIBUTING.md](.github/CONTRIBUTING.md) before opening a pull request. Questions and defects: [SUPPORT.md](.github/SUPPORT.md). Security vulnerabilities: [SECURITY.md](.github/SECURITY.md). Community conduct: [CODE_OF_CONDUCT.md](.github/CODE_OF_CONDUCT.md).

## License

Code is licensed under the [MIT License](LICENSE). GSAP and bundled fonts retain their own licenses; see [NOTICE](NOTICE). The `yesid` name and marks are covered by [TRADEMARK.md](TRADEMARK.md).
