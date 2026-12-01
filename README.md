# SkinHolderWeb

SkinHolderWeb is a private Spanish-language application for viewing the signed-in user's portfolio
statistics and managing their account. The Astro server acts as a backend for the frontend (BFF)
and connects to SkinHolderAPI over loopback.

It includes the login flow, the statistics and account API endpoints, and the summary, evolution,
markets, items, movers, composition, registros, activity and account pages, built on shared UI and
chart components.

## Stack

Astro 7 SSR with the standalone Node adapter, React 19 islands, TypeScript 6 in strict mode,
Tailwind CSS 4, astro-icon, React SVG charts powered by D3 and Zod-validated Astro content
collections. UI motion uses a TypeScript spring. Prettier, Vitest, Playwright with axe, GitHub
Actions and Dependabot support development.

## Local development

Use Node.js 24 and npm. Run SkinHolderAPI with its development configuration to exercise login
and authenticated requests. [Example web environment](.env.example)

```bash
npm ci
npm run dev
```

The development server starts at [localhost:4321](http://localhost:4321).

```bash
npm run format:check
npm run typecheck
npm test
npm run build
```

See the [development guide](.agents/development.md) for all commands and checks, and the
[testing guide](.agents/testing.md) to run the end-to-end and accessibility suites against a local API.

## Deployment

See the [deployment guide](.agents/deploy.md) for the VPS setup, nginx, PM2, Turnstile and release checks.
