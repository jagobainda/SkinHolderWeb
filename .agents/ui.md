# UI design system

SkinHolderWeb combines **Neumorphism** (Soft UI) for visual structure with **Apple Motion** for interactive behavior on SkinHolder's dark brand palette. All UI copy is in Peninsular Spanish; all code, tokens and documentation are in English.

## Visual principles (Neumorphism)

- **One material, one light:** Page, cards and controls share the single surface `--color-paper`. Depth comes only from a pair of shadows, near-black bottom-right and a lighter grey top-left, from one light source at the top left. There are no decorative borders or divider rules.
- **Four surface states:** flat (no shadow) → inset (`.neu-inset`, `.neu-inset-sm`) → raised (`.neu-raised-sm`, `.neu-raised`, `.neu-raised-lg`) → convex (hover gradient on `.neu-press`). Shadow offset scales with size: `3–5px` for controls, `10px` for cards and `22px` for dialogs, with blur twice the offset.
- **Alternate raised and inset:** Every major `<section>` is a raised `.neu-card` (`--radius-card` `36px`, fluid padding `--card-padding`). Inside a card, KPIs, notes, empty and error states, fields and badges are inset; buttons, segmented tracks and mobile table rows are raised. Never nest more than three levels.
- **Single rounded family:** Self-hosted variable `Manrope` (weights `200–800`, `latin` subset from `@fontsource-variable/manrope`, `display: swap`) delivered via Astro's `fonts` API (`fontProviders.local()`) and `<Font cssVariable="--font-manrope" preload />` in `BaseLayout.astro`. Zero CDN requests. See [ADR 0014](decisions/0014-dark-neumorphic-surface.md) for why Manrope replaces the Poppins of the reference style.
- **Weight carries hierarchy:** Titles use `600`, body `450`, large figures `300` (`display`), `400` (`hero`) or `500` (`default`). Uppercase appears only in `.eyebrow` labels (`12px`, `700`, `+0.12em`, `--color-muted`) and table headers. Text is always flat; it never gets a shadow.
- **Grid with breathing room:** `.page-container` (`max-width: 1520px`, fluid side margin `--page-margin` up to `88px`) and `.layout-grid` (`repeat(12, minmax(0, 1fr))`, fluid gutter `--grid-gutter` up to `32px`). Cards stack with `40–48px` gaps and tiles inside a grid keep at least `20px` row gaps so shadows never touch. Breakpoints follow the standard Tailwind thresholds (`sm` 640px, `md` 768px, `lg` 1024px).
- **Engraved tables:** Table rows are separated by a groove, a `1px` `--shadow-dark` line over a `1px` `--shadow-light` highlight, instead of a rule. Row hover lightens the row by `3%` white.
- **Scarce accent:** `--color-accent` marks state only: the current navigation item, the selected segment or page, focus, the primary action label and the success toast. Selection is always inset plus accent text and bold weight, never shadow alone.

Component classes (`.eyebrow`, `.neu-*`, `.page-container`, `.layout-grid`, `.data-table`) live in `@layer components` of `src/styles/global.css`, so Tailwind utilities on the same element override them without `!important`.

## Motion principles (Apple Motion)

- **Engine:** `src/lib/motion/spring.ts` and `src/lib/motion/reduced-motion.ts` (see [ADR 0009](decisions/0009-motion-engine.md)).
- **Critically damped springs (`ζ = 1`, `ω = 26–28 rad/s`):** No bounce or overshoot. Mid-flight retargeting preserves position and velocity (`SegmentedControl` indicator, `<dialog>` panels, mobile menu sheet, `Toast`). `ConfirmDialog` couples the opacity of the panel and its backdrop to the same spring through `--dialog-opacity`.
- **Segmented indicator:** The indicator is an inset pill that slides inside a raised track. It clips a second, `aria-hidden` layer of accent labels that moves in the opposite direction, so the selected label stays accent and bold during the whole trip. That layer draws its text with `::before { content: attr(data-label) }`, so each label exists once in the DOM for assistive technology and text locators. The real label takes the same weight as its copy so both layers wrap identically. Before hydration the checked label is drawn inset in CSS.
- **Press is a shadow change:** `.neu-press` goes from raised to convex on hover and to inset with `scale(0.98)` on `:active`. Pressing reacts in `60ms`; release and hover ease out in `180ms`. Colour changes fade in `200ms`. State updates never wait for animations, and `requestAnimationFrame` loops stop at rest and clean up on unmount.
- **Live reduced motion:** Both CSS (`@media (prefers-reduced-motion: reduce)`) and JS (`subscribeReducedMotion`) settle transitions immediately when reduced motion is enabled or toggled mid-animation. Shadow changes remain; scaling and translation are removed.

## Design tokens (`src/styles/global.css`)

Color, type and radius tokens are defined once in `@theme`; shadow recipes, spacing and motion timings live in `:root`. Never hardcode hex values in components or pages. See [ADR 0014](decisions/0014-dark-neumorphic-surface.md) for contrast and CVD validation.

| Token                     | Value                     | Usage                                                                   |
| ------------------------- | ------------------------- | ----------------------------------------------------------------------- |
| `--color-paper`           | `#1C1C1C`                 | The single material: page, cards, controls, dialogs                     |
| `--color-surface`         | `#252525`                 | Non-text fills only: empty heatmap cells and bar tracks                 |
| `--color-rule`            | `#333333`                 | Chart gridlines                                                         |
| `--color-rule-strong`     | `#E0E0E0`                 | Link underline decoration                                               |
| `--color-edge`            | `rgb(224 224 224 / 0.12)` | `1px` field outline; all raised controls under `prefers-contrast: more` |
| `--color-ink`             | `#E0E0E0`                 | Primary text, headings and single data series                           |
| `--color-ink-soft`        | `#DDDDDD`                 | Table cells and secondary numeric values                                |
| `--color-muted`           | `#9A9A9A`                 | Metadata, eyebrow labels, table headers, null placeholders              |
| `--color-accent`          | `#B8D600`                 | Active state, primary action label, focus outline                       |
| `--color-on-accent`       | `#111111`                 | Text on an accent fill (skip link)                                      |
| `--color-danger`          | `#FF6B6B`                 | Error text, destructive action label, invalid field outline             |
| `--color-positive`        | `#81C784`                 | Positive deltas (always paired with `+` and upward arrow)               |
| `--color-negative`        | `#FF6B6B`                 | Negative deltas (always paired with `−` and downward arrow)             |
| `--color-market-steam`    | `#36B368`                 | Steam data series and swatch                                            |
| `--color-market-gamerpay` | `#019EFF`                 | GamerPay data series and swatch                                         |
| `--color-market-csfloat`  | `#DCDCDC`                 | CSFloat data series and swatch                                          |
| `--color-invested`        | `#9A9A9A`                 | Invested baseline series (always dashed + `≈`)                          |
| `--color-series-neutral`  | `#9A9A9A`                 | Neutral/residual chart marks                                            |

| Shadow / radius                    | Value                                      | Usage                                                      |
| ---------------------------------- | ------------------------------------------ | ---------------------------------------------------------- |
| `--shadow-dark` / `--shadow-light` | `#0D0D0D` / `#2B2B2B`                      | The shadow pair (`#000000` dark under higher contrast)     |
| `--neu-raised-sm`                  | `5px 5px 11px` + `-5px -5px 11px`          | Buttons, segmented tracks, tooltips, toasts, mobile rows   |
| `--neu-raised`                     | `10px 10px 22px` + `-10px -10px 22px`      | Cards                                                      |
| `--neu-raised-lg`                  | `22px 22px 44px` + `-22px -22px 44px`      | Dialogs and the mobile menu sheet                          |
| `--neu-inset-sm` / `--neu-inset`   | `inset 3px 3px 7px` / `inset 6px 6px 12px` | Pressed and selected states, KPIs, notes, fields (focused) |
| `--radius-card`                    | `2.25rem` (`36px`)                         | Cards, dialogs                                             |
| `--radius-row`                     | `1.5rem` (`24px`)                          | KPI tiles, notes, segmented tracks, mobile table rows      |
| `--radius-control`                 | `1.25rem` (`20px`)                         | Buttons and fields                                         |
| `--radius-chip`                    | `0.75rem` (`12px`)                         | Tooltips and small inset tiles                             |

### Typography scale

| Token / role     | Size                               | Weight | Tracking             |
| ---------------- | ---------------------------------- | ------ | -------------------- |
| `--text-display` | `clamp(2.5rem, 5vw, 4rem)`         | `600`  | `-0.03em`            |
| `--text-h2`      | `clamp(1.75rem, 3vw, 2.5rem)`      | `600`  | `-0.03em`            |
| Section title    | `clamp(1.125rem, 1.6vw, 1.375rem)` | `600`  | `0`                  |
| `--text-lead`    | `1.0625rem` (`17px`)               | `450`  | `0`                  |
| `--text-body`    | `0.9375rem` (`15px`)               | `450`  | `0`                  |
| `.eyebrow`       | `0.75rem` (`12px`)                 | `700`  | `+0.12em`, uppercase |

- `PageHeader` sets every authenticated page `<h1>` in `text-display`, or in `text-h2` on the item and registro detail pages, with its description below in `text-lead`. The login page uses `text-display`; the error and 404 pages use `text-h2` inside a card next to their large light status code.
- `Kpi` has three value sizes: `default` (`clamp(1.625rem, 2.4vw, 2.25rem)`, `500`), `hero` (`clamp(2.25rem, 4.5vw, 3.75rem)`, `400`) and `display` (`clamp(2.75rem, 7vw, 6.25rem)`, `300`). `display` is reserved for the single protagonist figure of the summary page.

## Layouts and navigation

- `src/layouts/BaseLayout.astro`: Shared `<html lang="es">`, `noindex, nofollow`, `color-scheme: dark`, favicons, `<Font />`, and `global.css`.
- `src/components/ui/BrandMark.astro`: The brand mark SVG, shown inside a raised round button in the app layout and on the login, error and 404 pages.
- `src/layouts/AppLayout.astro`: Wraps authenticated views with skip link (`#main`), brand header, corner metadata (`username`, `lastRegistroAt`), numbered primary navigation (`01 Resumen` … `09 Cuenta` from `src/lib/navigation.ts`) in a raised track with the current page inset and `aria-current="page"`, an accessible `<dialog>` bottom sheet on mobile with raised rows, zero-JS `<form method="post" action="/auth/logout">`, `<main id="main">`, and corner footer. Each page renders its own single `<h1>`.

## UI primitives (`src/components/ui/`)

All primitives work both in unhydrated Astro SSR and inside hydrated React islands.

| Primitive          | Purpose                                                                                                                                                                                                                                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`           | Raised `.neu-press` button (`primary` accent label, `secondary` ink, `ghost` muted, `danger` danger label; `sm`/`md`; `loading`; `min-h-11`). Disabled buttons go flat.                                                                                                                                                 |
| `ArrowLink`        | Underlined link with `↗` icon shifting `+2px` on hover; `back` puts a `←` icon first that shifts `−2px`.                                                                                                                                                                                                                |
| `TextField`        | Inset `.neu-field` input (`min-h-13`, `1px` edge, deeper inset on focus, danger edge when invalid) with eyebrow label, hint and `role="alert"` error.                                                                                                                                                                   |
| `SegmentedControl` | Native radio group in a raised track with a spring-driven inset indicator that clips an accent label layer (`ResizeObserver` + live reduced-motion).                                                                                                                                                                    |
| `Select`           | Native `<select>` styled as an inset `.neu-field` with a rounded chevron.                                                                                                                                                                                                                                               |
| `DataTable`        | Generic typed table with right-aligned tabular numbers, engraved row grooves, optional client sorting (`aria-sort`, uncontrolled or controlled with `sortKey`, `sortDirection` and `onSortChange`), and raised stacked rows below `768px` (`.data-table-stacked` using `data-label`, no horizontal overflow on mobile). |
| `Kpi`              | Inset tile with `default`, `hero` or `display` scale, optional `Delta` and `ApproxIndicator`.                                                                                                                                                                                                                           |
| `Badge`            | Inset pill status/tag label (`neutral`, `accent`, `danger`, `positive`, `muted` set the text colour).                                                                                                                                                                                                                   |
| `ConfirmDialog`    | Modal raised `<dialog>` (`showModal()`) over a dark veil, spring Y-slide, `Escape`, backdrop close, focus restoration and free `children` slot.                                                                                                                                                                         |
| `Toast`            | Raised live status banner (`role="status"` / `role="alert"`), `info`/`success`/`error` dot and label, optional dismiss.                                                                                                                                                                                                 |
| `Skeleton`         | Inset loading placeholder (`text`, `kpi`, `row`, `chart`, `block`) with `role="status"` label.                                                                                                                                                                                                                          |
| `EmptyState`       | Inset empty state with optional action slot. `description={null}` hides the default description.                                                                                                                                                                                                                        |
| `ErrorState`       | Inset alert panel (`role="alert"`, danger dot and eyebrow) with optional retry `Button`. Sections and `ChartFrame` share it.                                                                                                                                                                                            |
| `SectionHeader`    | Eyebrow number above the section title (`"01 — Título"` for assistive technology) with right-aligned metadata/legend slot.                                                                                                                                                                                              |
| `Value`            | Formats numeric/date values via `src/lib/format.ts`; renders `"—"` with accessible `nullReason` on nullish inputs.                                                                                                                                                                                                      |
| `Delta`            | Signed change (`+`/`−`), directional arrow SVG, sr-only direction label and semantic color.                                                                                                                                                                                                                             |
| `ApproxIndicator`  | Visible `"≈"` mark (`<abbr>`) with accessible explanation.                                                                                                                                                                                                                                                              |
| `MarketLabel`      | Market round swatch + name; GamerPay displays `"histórico · cerrado en mayo de 2026"` by default.                                                                                                                                                                                                                       |
| `FilterBar`        | Configurable market/range/granularity/period bar; renders accessible `<a>` links in a raised track with the current one inset via `buildHref` in SSR, or interactive `SegmentedControl` with `onChange` in islands.                                                                                                     |
| `PageHeader`       | Astro page header: optional back `ArrowLink`, the page `<h1>`, an inline slot for badges and the description below.                                                                                                                                                                                                     |

Shared CSS helpers cover the remaining cases: `.neu-note` (inset callout with a leading dot; `.neu-note-accent` and `.neu-note-danger` tint the dot) and `.neu-press` on links and pagination, where `aria-current` draws the pressed state and `aria-disabled="true"` the flat one.

## Charts (`src/components/charts/`)

- **Real-size marks:** Each chart measures its container on the client and uses that width as the SVG `viewBox` width, so labels stay at `11px` and strokes keep their thickness at any width. SSR renders the full SVG at a default width of `760` units. Tick density, label truncation and inline values adapt to the measured width. Heights are fixed in pixels.
- **Color:** A single series uses `--color-ink`; `--color-accent` is reserved for highlighted marks such as the Pareto threshold. Market series use the market tokens from `src/lib/markets.ts`. Signed bars use `--color-positive`/`--color-negative` with a `Subida`/`Bajada` legend by default.
- **Market pairs:** Spread and ratio series compare two markets, so they never use a market or accent color. They use `--color-ink` solid, `--color-series-neutral` dashed and `--color-ink` dotted, named in the legend and the tooltip. The parity reference is a solid `--color-muted` line.
- **Calendar:** The activity calendar draws rounded cells and ramps `--color-ink` at opacities `0.42`, `0.6`, `0.8` and `1`, so level 1 keeps at least `3:1` against the empty `--color-surface` cells. Cells measure `10–22px`; when the range does not fit, the calendar scrolls horizontally inside its frame.
- **Frame:** `ChartFrame` sits flat inside its card, toggles its accessible table with a raised pill button and reuses `EmptyState` and `ErrorState`. Tooltips are small raised chips that float over the plot at every width, and line charts follow pointer and touch input.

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
- **Keyboard and focus:** Buttons, links styled as buttons, form fields, chart legend toggles and chart actions meet `min-h-11` (`44px`). The sortable `DataTable` header button stays visually `32px` tall so dense headers stay compact, and a `::before` layer extends its target to `44px`. All controls expose visible `2px` `--color-accent` `:focus-visible` outlines with a `4px` offset (`3px` under `prefers-contrast: more`); focus is never shown by a shadow change alone, and dialogs restore focus when they close.
- **Low-contrast material:** Neumorphic shapes sit below `1.5:1` against the page, so controls are identified by their text, icon, accent state or field edge, never by shadow alone. Under `prefers-contrast: more` the dark shadow deepens to `#000000`, text turns white and cards, controls, fields, notes, segmented tracks and stacked rows get a visible `1px` edge.
- **Never color alone:** Deltas pair sign + arrow + screen-reader text; markets pair swatch + name; null cells show `"—"` with an accessible reason; approximate metrics show `"≈"` with explanation; selection pairs inset shape + accent + bold weight.
- **Strict CSP — zero SSR inline `style`:** Never pass `style={...}` in React SSR output or emit inline `style="..."` / `<style>` / `<script>` tags outside Astro's managed pipeline. Client-side motion may update `element.style.transform` / dimensions exclusively inside browser effects via CSSOM.
