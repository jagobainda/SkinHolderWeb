---
name: astro-implement
description: Implement a feature, page, component or change in SkinHolderWeb following its Astro SSR, React island, and project conventions. Invoke as `/astro-implement <what to build>`.
argument-hint: what to implement (page, component, content collection, script, fix...)
---

# astro-implement

Follow [AGENTS.md](../../../AGENTS.md) first, including its linked project rules.
Reuse existing patterns, libraries and styles when they fit. Clarify ambiguity that would
change the requested scope or behaviour.

## Stack

- **Astro** (latest stable) with TypeScript in `strict` mode (`astro/tsconfigs/strict`).
- **React** islands for interactive UI.
- **Tailwind CSS** via `@tailwindcss/vite`, with the theme defined in CSS.
- **Inline SVG** for icons and marks, with `aria-hidden="true"` when decorative and colours from
  theme tokens through `currentColor`. There is no icon library.
- **Motion** through the project spring in `src/lib/motion/` (client-side only — see the motion section below).
- **Content Collections + Zod** for structured or repeated content (`src/content.config.ts`).
- **@astrojs/node** adapter in standalone mode.

## Rendering and data

`astro.config.mjs` uses `output: "server"`. All routes, including the 404 page, render on demand.
See [ADR 0002](../../../.agents/decisions/0002-server-output.md).

Hydrate React islands where interactivity is needed. Browser-side requests go only to the site's own
endpoints: `/api/*` for statistics and account data, and `/auth/login` and `/auth/logout` for the
session. Follow the [BFF architecture](../../../.agents/architecture.md) for server-side API calls.

## Project structure

| Path | Contents |
| --- | --- |
| `src/components/charts/` | SVG chart components built on D3 primitives ([ADR 0010](../../../.agents/decisions/0010-chart-library.md)). |
| `src/components/sections/` | Larger page sections and modals. |
| `src/components/ui/` | Shared UI primitives such as buttons, modals and tabs. |
| `src/components/pages/` | Per-page composition components. |
| `src/content/` | Content collection data. |
| `src/content.config.ts` | Collection loaders and schemas. |
| `src/layouts/` | Shared and specialised layouts. |
| `src/lib/` | Shared TypeScript helpers and types. |
| `src/pages/` | Astro routes and server endpoints. |
| `src/scripts/` | Client modules organised by domain, created on demand. |
| `src/styles/` | Tailwind entry point and theme tokens. |

- Keep routes thin. Render per-page composition from `src/components/pages/`.
- Reuse UI primitives and keep components small and focused.
- Render every HTML page through `BaseLayout` to share document metadata.

## Component anatomy

- In Astro frontmatter, keep imports, typed props, data fetching and small one-off transformations.
  Put reusable or testable logic in plain TypeScript modules under `src/lib/`.
- Keep component-specific browser logic in its `<script>`. Put larger or shared client logic in
  a domain module under `src/scripts/`, such as `animations.ts` or `forms.ts`. Import each module
  from the component that needs it. A global bootstrap, if required on every page, only coordinates
  those domain modules.
- Keep Astro styles scoped. Use `is:global` when styles must reach child component output.
- Pass frontmatter values to a client `<script>` via `data-*` attributes read with `getAttribute`
  so the script can continue to use module imports.

## Styling (Tailwind)

- Use `src/styles/global.css` for `@import "tailwindcss";`, `@theme` design tokens and shared dark
  theme variables. Keep component rules with their components.
- Use standard Tailwind utilities and reserve arbitrary values for one-off cases.
- Reference theme CSS variables with Tailwind's parenthesis shorthand, such as `bg-(--bg-primary)`.
- Add a type hint when the utility is ambiguous, such as `text-(color:--my-var)`.
- Run Prettier to sort Tailwind classes.
- Add reusable colours to the theme tokens.

## TypeScript

- Use strict typing. Avoid implicit `any`.
- Give each Astro component that accepts props an explicit `interface Props` in its frontmatter.
- Put shared types in `src/lib/`.
- Prefer discriminated unions for variants, such as
  `{ kind: "link"; href: string } | { kind: "button"; onClickId: string }`.

## Motion

- Motion follows `.agents/ui.md` and ADR 0009: critically damped springs from
  `src/lib/motion/spring.ts` that keep position and velocity when interrupted, plus CSS
  transitions for simple fades. Do not add an animation library.
- Motion runs **only** in client-side code (island effects or component `<script>`), never in the
  frontmatter or during SSR. Dispose springs and listeners on unmount.
- Respect reduced motion live with `src/lib/motion/reduced-motion.ts`; never delay a click,
  navigation or task waiting for an animation.

## Content

Model structured or repeated content as a collection with a Zod schema and a loader in
`src/content.config.ts`. Use `getCollection` or `getEntry` to read it.

Store Spanish (Spain) page copy in `src/content/pages/<route>.json`. The `pages` schema requires
the string fields `title` and `description`. Read the entry with `getEntry("pages", "<route>")`
and pass `title` and `description` to the layout. The page `<h1>` is the last `Breadcrumb`
segment, rendered by `AppLayout` (or by the page on login, 404 and error); do not add a separate
heading block. Store other UI strings in the single shared copy module `src/lib/copy.ts`.

## Indexing

`BaseLayout` emits `noindex, nofollow`, and `robots.txt` disallows crawling.
Follow [ADR 0003](../../../.agents/decisions/0003-private-app-no-indexing.md) for the private app's
metadata policy. The production URL is defined in `src/lib/seo.ts`.

## Code style and checks

Follow the [development guide](../../../.agents/development.md) for Prettier options and validation.
Keep source code, tests, configuration and scripts free of comments. Run `npm run format` and
the pre-PR checks.
