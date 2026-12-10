# Agent documentation index

Read the documents below before the corresponding work. Follow links explicitly;
this index does not load their contents. Paths are relative to this repository.

## Mandatory rule: no comments in code

Never write a single comment in source code: no `//`, `/* */`, JSDoc `/** */`,
`<!-- -->` in HTML/Astro templates, `{/* */}` in JSX, `#`. This includes tests,
config files and scripts.

- If a comment would excuse or explain confusing code, fix the code instead in
  the simplest way (rename, extract, simplify).
- If it would record a technical decision that is not obvious from the code, add
  a short ADR in [.agents/decisions/](.agents/decisions/) instead.
- When you change code that carries an existing comment, remove the comment.

Why: agents read comments instead of the code, trust them and stop reviewing the
code critically, so bugs that contradict a comment go unnoticed. Details in
[.agents/general.md](.agents/general.md).

## Current state

SkinHolderWeb uses Astro SSR with standalone Node and React islands. It includes login and logout,
a shared app layout with a single top bar and breadcrumb, the 404 and error pages, and the BFF
endpoints for portfolio statistics and account management. The seven numbered sections are
implemented: summary, items with item detail, movers, composition, registros with registro detail
and attribution, activity and account, where the password change requires Turnstile. UI
primitives, SVG chart components, Vitest unit tests, Playwright end-to-end and axe tests and
GitHub Actions CI support them.

## Topics

| When                                                                  | Read                                                 |
| --------------------------------------------------------------------- | ---------------------------------------------------- |
| Every task                                                            | [.agents/general.md](.agents/general.md)             |
| Branching, committing or opening a PR                                 | [.agents/workflow.md](.agents/workflow.md)           |
| Scaffolding or changing application code, auth, sessions or API calls | [.agents/architecture.md](.agents/architecture.md)   |
| Running, testing, formatting or building the app, or changing CI      | [.agents/development.md](.agents/development.md)     |
| Writing or running unit, end-to-end or accessibility tests            | [.agents/testing.md](.agents/testing.md)             |
| Changing documentation, agent instructions or recording a decision    | [.agents/documentation.md](.agents/documentation.md) |
| Changing visual styles, UI primitives, motion or copy                 | [.agents/ui.md](.agents/ui.md)                       |

## Decisions

| Topic                                                                        | Read                                                                                               |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Why the web is a BFF with server-side session                                | [0001-bff-with-server-side-session.md](.agents/decisions/0001-bff-with-server-side-session.md)     |
| Why all routes render on the server                                          | [0002-server-output.md](.agents/decisions/0002-server-output.md)                                   |
| Why the app excludes public indexing                                         | [0003-private-app-no-indexing.md](.agents/decisions/0003-private-app-no-indexing.md)               |
| Why Astro gets the client IP from the trusted proxy                          | [0004-client-ip-from-trusted-proxy.md](.agents/decisions/0004-client-ip-from-trusted-proxy.md)     |
| Why refresh rotation requires a single Node process                          | [0005-single-node-process.md](.agents/decisions/0005-single-node-process.md)                       |
| Why TypeScript API types follow the C# DTOs                                  | [0006-api-types.md](.agents/decisions/0006-api-types.md)                                           |
| Why tests use Vitest, Playwright with the real API and axe                   | [0007-test-stack.md](.agents/decisions/0007-test-stack.md)                                         |
| Why the dark palette uses adjusted text and market colors                    | [0008-dark-palette-and-market-colors.md](.agents/decisions/0008-dark-palette-and-market-colors.md) |
| Why UI motion uses a TypeScript spring solver                                | [0009-motion-engine.md](.agents/decisions/0009-motion-engine.md)                                   |
| Why charts use D3 primitives in React SVG                                    | [0010-chart-library.md](.agents/decisions/0010-chart-library.md)                                   |
| Why the BFF aggregates inventory pages                                       | [0011-items-aggregation.md](.agents/decisions/0011-items-aggregation.md)                           |
| Why the session directory is resolved at runtime and the cookie is host-only | [0012-session-storage-and-cookie.md](.agents/decisions/0012-session-storage-and-cookie.md)         |
| Why the content security policy allows Turnstile only on login and account   | [0013-csp.md](.agents/decisions/0013-csp.md)                                                       |
| Why the neumorphic surface keeps the dark palette and uses Manrope           | [0014-dark-neumorphic-surface.md](.agents/decisions/0014-dark-neumorphic-surface.md)               |
| Why markets are Steam, CSFloat and Buff and why Buff uses #9B7BF0            | [0015-buff-market-and-colors.md](.agents/decisions/0015-buff-market-and-colors.md)                 |
| Why Items spans the full page width and stacks its table below xl            | [0016-full-width-items-table.md](.agents/decisions/0016-full-width-items-table.md)                 |
| Why Items shows as many rows as fit the window from xl                       | [0017-items-rows-by-height.md](.agents/decisions/0017-items-rows-by-height.md)                     |
| Why npm overrides the version of css-what                                    | [0018-css-what-override.md](.agents/decisions/0018-css-what-override.md)                           |
