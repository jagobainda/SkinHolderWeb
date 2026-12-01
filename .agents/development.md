# Development

## Setup

Use Node.js 24 and npm. Run `npm ci` in the repository root to install from `package-lock.json`.
The project uses TypeScript 6. API types are maintained from the upstream C# DTOs.
[ADR 0006](decisions/0006-api-types.md)

Run `npx playwright install chromium` once to install the browser for the end-to-end suite.

## Commands

| Command                        | Purpose                                                            |
| ------------------------------ | ------------------------------------------------------------------ |
| `npm run dev`                  | Start the Astro development server.                                |
| `npm run build`                | Build the standalone SSR app under `dist/`.                        |
| `npm run preview`              | Serve the built app locally.                                       |
| `npm run astro -- <command>`   | Run an Astro CLI command.                                          |
| `npm run format`               | Format project files with Prettier.                                |
| `npm run format:check`         | Check formatting with Prettier.                                    |
| `npm run typecheck`            | Check Astro and TypeScript files with `astro check`.               |
| `npm test`                     | Run Vitest unit tests once. An empty suite exits successfully.     |
| `npm run test:e2e`             | Run the Playwright end-to-end and axe suite against the local API. |
| `npm audit --audit-level=high` | Fail on high or critical npm advisories.                           |

Before opening a PR, run `npm run format:check`, `npm run typecheck`, `npm test`,
`npm run build` and `npm audit --audit-level=high`. Vitest searches for `*.test.ts` under
`src/` and `tests/unit/` and uses the Node environment.

On Windows, run Vitest from a path with an uppercase drive letter such as `C:\...`. A lowercase
drive letter such as `c:\...` can cause Vitest to fail with `failed to find the current suite`.

The end-to-end suite needs a local SkinHolderAPI with a reseeded database. The [testing guide](testing.md)
describes the setup and the scenario scripts `test:e2e:short-token`, `test:e2e:turnstile-failure` and
`test:e2e:screenshots`.

## Code and copy

Follow the [no-comments rule](general.md#no-comments-in-code). [Prettier](../.prettierrc.json)
uses four spaces, double quotes, semicolons, a print width of 120, trailing commas wherever
supported, spaces inside object braces, no parentheses for single-parameter arrow functions
when optional, and LF line endings. The Astro plugin formats `.astro` files and the Tailwind
plugin sorts classes.

| Directory            | Contents                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `src/pages/`         | Thin Astro routes.                                                                         |
| `src/layouts/`       | Shared HTML document structure.                                                            |
| `src/components/`    | Reusable cards, sections, UI primitives and per-page composition, including React islands. |
| `src/content/pages/` | Page titles, headings and descriptions validated by `src/content.config.ts`.               |
| `src/lib/`           | Shared TypeScript helpers and types.                                                       |
| `src/styles/`        | Tailwind entry point and theme tokens.                                                     |

Write UI copy in Spanish (Spain). Store page-level copy in the `pages` content collection and
shared strings in the single module `src/lib/copy.ts`. [UI guide](ui.md)

## Continuous integration

The [CI workflow](../.github/workflows/ci.yml) runs on pushes and pull requests targeting
`main`. Each job uses Node.js 24 and `npm ci`. Separate jobs run the build, type check,
format check, unit tests and npm audit. Run end-to-end tests locally with a real SkinHolderAPI
instance.
