# 0010 Chart library

## Status

Accepted.

## Context

SkinHolderWeb renders eight chart types inside React 19 islands within an Astro 7 SSR application (`output: "server"`): multi-series line, drawdown, signed vertical and horizontal bar, activity calendar heatmap, diverging period-return heatmap, attribution waterfall, Pareto concentration, and inline sparklines.

The stack enforces four constraints that rule out most off-the-shelf React charting libraries:

- Complete SVG output during SSR (`renderToString`) without relying on client-side `ResizeObserver` containers that render an empty `0x0` box on the server.
- Strict Content Security Policy without inline `style` attributes in SSR HTML, styling marks through SVG presentation attributes and CSS custom properties (`var(--color-*)`).
- Exact Swiss Design geometry (zero border radius, no shadows, 1 px solid gridlines, 2 px baseline rule, 11 px tabular labels) and native accessibility (`role="img"`, `<title>`, `<desc>`, keyboard navigation, `aria-live="polite"` readouts, and an accessible HTML table twin).
- Small client JavaScript footprint for React 19 islands.

Benchmark measurements (`esbuild`, minified ESM with React externalized, React 19.3.1 SSR) on a comparable line and bar workload:

- `d3-scale` + `d3-shape` + `d3-array` + custom React SVG: 47.79 KB min, 15.33 KB gzip (13.61 KB Brotli), full SSR `<svg viewBox>`, no `ResizeObserver`, no inline `style` attributes, direct support for heatmaps, waterfall, and Pareto.
- `visx` (`@visx/{scale,shape,axis,grid,group,responsive}@4.0.0`): 68.93 KB min, 24.55 KB gzip (21.77 KB Brotli), `ParentSize` renders an empty container in SSR, emits inline `style` attributes, and still requires manual composition for waterfall, Pareto, and full heatmap matrices.
- Larger libraries (`@observablehq/plot` 100.97 KB gzip, `@nivo/{line,bar}` 108.88 KB gzip, `recharts` 132.88 KB gzip, `echarts` 187.07–378.24 KB gzip) fail SSR without DOM shims or `ResizeObserver`, emit inline `style` attributes, or cannot resolve CSS variables in SSR SVG.

## Decision

Use `d3-scale`, `d3-shape`, and `d3-array` as pure math and path-generation primitives inside custom React SVG components under `src/components/charts/`, sharing a responsive `viewBox` (`width: 100%`), CSS custom property tokens, and a common `ChartFrame` wrapper.

The server renders each SVG with a default `viewBox` width. After hydration, a `ResizeObserver` on the chart container replaces it with the measured width so 11 px labels and stroke widths keep their real size instead of scaling with the container.

`visx` was rejected as the closest alternative because its responsive wrapper does not render SVG on the server, its components inject inline `style` attributes that conflict with the strict CSP, and it adds ~9 KB gzip while still leaving waterfall, Pareto, and accessibility table views to custom code.

## Consequences

- Every chart renders a complete, responsive `<svg viewBox>` on the server with zero inline `style` attributes and full CSS variable resolution.
- Until an island hydrates, its chart scales with the default `viewBox`. Scales, ticks and label density are then recomputed for the measured width.
- Client chart bundle stays near 15 KB gzip for the math layer and has zero React peer-dependency friction across React 19 updates.
- All chart chrome, Swiss Design geometry, keyboard navigation, and accessible table twins live in one owned layer (`src/components/charts/`) that we maintain and test directly.
