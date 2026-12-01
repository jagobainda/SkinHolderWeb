# UI design system

SkinHolderWeb combines **Swiss Design** for visual structure with **Apple Motion** for interactive behavior on a dark theme. All UI copy is in Peninsular Spanish; all code, tokens and documentation are in English.

## Visual principles (Swiss Design)

- **Single grotesk family:** Self-hosted variable `Inter Tight` (weights `100–900`, `latin` subset from `@fontsource-variable/inter-tight`, `display: swap`, fallbacks `"Helvetica Neue", Helvetica, Arial, sans-serif`) delivered via Astro's `fonts` API (`fontProviders.local()`) and `<Font cssVariable="--font-inter-tight" preload />` in `BaseLayout.astro`. Zero CDN requests.
- **Zero radius, zero shadows:** Every block, input, button, badge, dialog and table uses `border-radius: 0` and `box-shadow: none`. Hierarchy comes from typography scale, alignment and crisp `1px`/`2px` rules.
- **12-column grid:** `.swiss-container` (`max-width: 1520px`, fluid side margin `clamp(1rem, 2.8vw, 2.5rem)`) and `.swiss-grid` (`repeat(12, minmax(0, 1fr))`, `20px` gutter). Breakpoints follow standard Tailwind mobile-first thresholds (`sm` 640px, `md` 768px, `lg` 1024px).
- **Left alignment and tabular figures:** Prose and headings are always left-aligned in sentence case. Only table headers and compact metadata labels (`11–12px`, `+0.02em–0.03em`) use uppercase. Numeric columns are right-aligned and use `.tnum` (`font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1`).
- **Numbered sections and corner metadata:** Major sections open with `<SectionHeader number="01" title="…" meta="…" />` (`2px` top rule in `--color-rule-strong`). Secondary context (username, last registro timestamp, currency/timezone) sits in header and footer corners at `12px` in `--color-muted`.

## Motion principles (Apple Motion)

- **Engine:** `src/lib/motion/spring.ts` and `src/lib/motion/reduced-motion.ts` (see [ADR 0009](decisions/0009-motion-engine.md)).
- **Critically damped springs (`ζ = 1`, `ω = 26–28 rad/s`):** No bounce or overshoot. Mid-flight retargeting preserves position and velocity (`SegmentedControl` indicator, `<dialog>` panels, `Toast`).
- **Immediate response:** Buttons react immediately on `:active`, state updates never wait for animations, and `requestAnimationFrame` loops stop at rest and clean up on unmount.
- **Live reduced motion:** Both CSS (`@media (prefers-reduced-motion: reduce)`) and JS (`subscribeReducedMotion`) settle transitions immediately when reduced motion is enabled or toggled mid-animation.

## Design tokens (`src/styles/global.css`)

All color and scale tokens are defined once in `@theme` inside `src/styles/global.css`. Never hardcode hex values in components or pages. See [ADR 0008](decisions/0008-dark-palette-and-market-colors.md) for contrast and CVD validation.

| Token                     | Value     | Usage                                                                                          |
| ------------------------- | --------- | ---------------------------------------------------------------------------------------------- |
| `--color-paper`           | `#1C1C1C` | Main page canvas                                                                               |
| `--color-surface`         | `#252525` | Elevated surfaces, dialogs, control tracks, table row hover                                    |
| `--color-rule`            | `#333333` | Hairline borders, table row dividers, chart gridlines                                          |
| `--color-rule-strong`     | `#E0E0E0` | `2px` section rules, `1px` KPI and table header rules                                          |
| `--color-ink`             | `#E0E0E0` | Primary text and headings                                                                      |
| `--color-ink-soft`        | `#DDDDDD` | Table cells and secondary numeric values                                                       |
| `--color-muted`           | `#9A9A9A` | Metadata, labels, uppercase table headers, null placeholders                                   |
| `--color-accent`          | `#B8D600` | Single brand accent: primary buttons, active indicators, focus outline                         |
| `--color-accent-strong`   | `#7A9000` | Hover/pressed state of accent controls                                                         |
| `--color-on-accent`       | `#111111` | Text placed on `--color-accent`, `--color-accent-strong`, `--color-danger`, `--color-positive` |
| `--color-danger`          | `#FF6B6B` | Error text, invalid borders, alert rules                                                       |
| `--color-danger-strong`   | `#CC3333` | Destructive solid button background (always with `--color-on-danger`)                          |
| `--color-on-danger`       | `#FFFFFF` | Text placed on `--color-danger-strong`                                                         |
| `--color-positive`        | `#81C784` | Positive deltas (always paired with `+` and upward arrow)                                      |
| `--color-negative`        | `#FF6B6B` | Negative deltas (always paired with `−` and downward arrow)                                    |
| `--color-market-steam`    | `#36B368` | Steam data series and swatch                                                                   |
| `--color-market-gamerpay` | `#019EFF` | GamerPay data series and swatch                                                                |
| `--color-market-csfloat`  | `#DCDCDC` | CSFloat data series and swatch                                                                 |
| `--color-invested`        | `#9A9A9A` | Invested baseline series (always dashed + `≈`)                                                 |
| `--color-series-neutral`  | `#9A9A9A` | Neutral/residual chart marks                                                                   |

### Typography scale

| Token / role     | Size                          | Weight    | Tracking                 |
| ---------------- | ----------------------------- | --------- | ------------------------ |
| `--text-display` | `clamp(3rem, 7vw, 6.5rem)`    | `600`     | `-0.055em` to `-0.065em` |
| `--text-h2`      | `clamp(1.75rem, 3.2vw, 3rem)` | `600`     | `-0.045em` to `-0.05em`  |
| `--text-lead`    | `1.125rem` (`18px`)           | `500`     | `-0.01em`                |
| `--text-body`    | `0.9375rem` (`15px`)          | `500`     | `-0.01em`                |
| `--text-meta`    | `0.75rem` (`12px`)            | `500–700` | `0` to `+0.03em`         |

## Layouts and navigation

- `src/layouts/BaseLayout.astro`: Shared `<html lang="es">`, `noindex, nofollow`, `color-scheme: dark`, favicons, `<Font />`, and `global.css`.
- `src/components/ui/BrandMark.astro`: The brand mark SVG shared by the app layout and the login, error and 404 pages.
- `src/layouts/AppLayout.astro`: Wraps authenticated views with skip link (`#main`), brand header, corner metadata (`username`, `lastRegistroAt`), numbered primary navigation (`01 Resumen` … `09 Cuenta` from `src/lib/navigation.ts`) with `aria-current="page"`, accessible `<dialog>` mobile menu, zero-JS `<form method="post" action="/auth/logout">`, `<main id="main">`, and corner footer. Each page renders its own single `<h1>`.

## UI primitives (`src/components/ui/`)

All primitives work both in unhydrated Astro SSR and inside hydrated React islands.

| Primitive          | Purpose                                                                                                                                                                                                                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`           | Rectangular action button (`primary`, `secondary`, `ghost`, `danger`; `sm`/`md`; `loading`; `min-h-11`).                                                                                                                                                                                                    |
| `ArrowLink`        | Underlined Swiss link with `↗` icon shifting `+2px` on hover.                                                                                                                                                                                                                                               |
| `TextField`        | Bottom-ruled input (`1.5px` rule, `3px` accent on focus) with linked label, hint and `role="alert"` error.                                                                                                                                                                                                  |
| `SegmentedControl` | Native radio group with spring-driven indicator (`ResizeObserver` + live reduced-motion).                                                                                                                                                                                                                   |
| `Select`           | Native `<select>` styled with Swiss bottom rule and linear chevron.                                                                                                                                                                                                                                         |
| `DataTable`        | Generic typed table with right-aligned tabular numbers, optional client sorting (`aria-sort`, uncontrolled or controlled with `sortKey`, `sortDirection` and `onSortChange`), and stacked card layout below `768px` (`.swiss-table-stacked` using `data-label`, eliminating horizontal overflow on mobile). |
| `Kpi`              | Frameless `1px` top-ruled KPI with `default` or `hero` scale, optional `Delta` and `ApproxIndicator`.                                                                                                                                                                                                       |
| `Badge`            | Rectangular `min-w-10 h-6` status/tag label (`neutral`, `accent`, `danger`, `positive`, `muted`).                                                                                                                                                                                                           |
| `ConfirmDialog`    | Modal `<dialog>` (`showModal()`), spring Y-slide, `Escape`, backdrop close, focus restoration and free `children` slot.                                                                                                                                                                                     |
| `Toast`            | Live status banner (`role="status"` / `role="alert"`), `info`/`success`/`error`, optional dismiss.                                                                                                                                                                                                          |
| `Skeleton`         | Rectangular loading placeholder (`text`, `kpi`, `row`, `chart`, `block`) with `role="status"` label.                                                                                                                                                                                                        |
| `EmptyState`       | Structured empty state with optional action slot.                                                                                                                                                                                                                                                           |
| `ErrorState`       | Alert error panel (`role="alert"`) with optional retry `Button`.                                                                                                                                                                                                                                            |
| `SectionHeader`    | `2px` top-ruled `"01 — Título"` section header with right-aligned metadata/legend slot.                                                                                                                                                                                                                     |
| `Value`            | Formats numeric/date values via `src/lib/format.ts`; renders `"—"` with accessible `nullReason` on nullish inputs.                                                                                                                                                                                          |
| `Delta`            | Signed change (`+`/`−`), directional arrow SVG, sr-only direction label and semantic color.                                                                                                                                                                                                                 |
| `ApproxIndicator`  | Visible `"≈"` mark (`<abbr>`) with accessible explanation.                                                                                                                                                                                                                                                  |
| `MarketLabel`      | Market square swatch + name; GamerPay displays `"histórico · cerrado en mayo de 2026"` by default.                                                                                                                                                                                                          |
| `FilterBar`        | Configurable market/range/granularity/period bar; renders accessible `<a>` links with `buildHref` in SSR or interactive `SegmentedControl` with `onChange` in islands.                                                                                                                                      |

## Charts (`src/components/charts/`)

- **Real-size marks:** Each chart measures its container on the client and uses that width as the SVG `viewBox` width, so labels stay at `11px` and strokes keep their thickness at any width. SSR renders the full SVG at a default width of `760` units. Tick density, label truncation and inline values adapt to the measured width. Heights are fixed in pixels.
- **Color:** A single series uses `--color-ink`; `--color-accent` is reserved for highlighted marks such as the Pareto threshold. Market series use the market tokens from `src/lib/markets.ts`. Signed bars use `--color-positive`/`--color-negative` with a `Subida`/`Bajada` legend by default.

## Formatting (`src/lib/format.ts`)

- **Money (`formatMoney`):** Desktop `F2 €` convention — 2 decimals, comma decimal separator, no thousands separator, single normal space before `€`, ASCII `-` for negatives (`1234.5` → `1234,50 €`, `-12.3` → `-12,30 €`, `-0` → `0,00 €`).
- **Signed money (`formatSignedMoney`):** `+12,30 €`, `−12,30 €` (Unicode minus `U+2212`), `0,00 €`.
- **Percentage points (`formatPoints`, `formatSignedPoints`):** API values are already percentage points (`7` → `7,00 %`, `+7,00 %`, `−0,30 %`) with a single normal space before `%` matching `€` spacing.
- **Ratios, integers and HHI:** `formatRatio` (default 2 decimals, comma), `formatInteger` (rounded, no grouping), `formatHhi` (3 decimals for `0–1` range).
- **Dates:** `formatDate` (`dd/MM/yyyy`) and `formatDateTime` (`dd/MM/yyyy HH:mm`) convert ISO instants with offset or `Z` to `Europe/Madrid`. `formatLocalDate` parses wall-clock `YYYY-MM-DD` strings (e.g., `UserInfoDto.createdAt`) without timezone conversion.
- **Nulls:** Every formatter returns `"—"` on nullish or invalid input; accessible explanations are rendered by `<Value>`.

## Copy organization

- Route-level metadata (`title`, `heading`, `description`) lives in `src/content/pages/<route>.json` (validated by `src/content.config.ts`).
- Shared UI strings live in the single module `src/lib/copy.ts`, grouped by area and exported as `copy`. Always import `copy` from it. This includes visible text, accessible names, chart `<desc>` summaries (as typed functions when they interpolate values), navigation labels and the Spanish device names derived from the `User-Agent`, which the account page shows back from the API.

## Accessibility and CSP rules

- **Landmarks and headings:** Every page has `<header>`, `<main id="main">`, `<footer>`, a skip link and exactly one `<h1>`.
- **Keyboard and focus:** Buttons, links styled as buttons, form fields, chart legend toggles and chart actions meet `min-h-11` (`44px`). The exception is the sortable `DataTable` header button, kept at `min-h-8` (`32px`) so dense table headers stay compact; it still exceeds the WCAG 2.2 AA `24px` target minimum (2.5.8). All controls expose visible `2px` `--color-accent` `:focus-visible` outlines (`3px` under `prefers-contrast: more`), and dialogs restore focus when they close.
- **Never color alone:** Deltas pair sign + arrow + screen-reader text; markets pair swatch + name; null cells show `"—"` with an accessible reason; approximate metrics show `"≈"` with explanation.
- **Strict CSP — zero SSR inline `style`:** Never pass `style={...}` in React SSR output or emit inline `style="..."` / `<style>` / `<script>` tags outside Astro's managed pipeline. Client-side motion may update `element.style.transform` / dimensions exclusively inside browser effects via CSSOM.
