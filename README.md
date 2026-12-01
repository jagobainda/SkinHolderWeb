# skinholderweb

SkinHolderWeb is a private viewer for the signed-in user's portfolio statistics. The Astro server
acts as a backend for the frontend (BFF) and connects to SkinHolderAPI.

## Stack

Astro SSR with the standalone Node adapter, React islands, strict TypeScript, Tailwind CSS,
astro-icon, d3-based SVG charts, and Zod-validated Astro content collections. Prettier, Vitest, GitHub Actions,
and Dependabot support development.

## Local development

Use Node.js 24 and npm.

```bash
npm ci
npm run dev
npm run format
npm run build
```

The development server starts at [localhost:4321](http://localhost:4321).

## Conventions

See the [development guide](.agents/development.md) for all commands and checks. Use the
[project-scoped `/astro-implement` skill](.claude/skills/astro-implement/SKILL.md) when working on
the application.

## Setup checklist

See [TODO.md](TODO.md) for the pages pending implementation.
