# 0007 Test with Vitest, Playwright and axe

## Status

Accepted.

## Context

The web is a BFF whose behavior depends on SkinHolderAPI: token rotation,
session revocation, Turnstile verification, CSRF checks and the production CSP
only show up end to end. Pure logic, formatting and chart geometry need fast
feedback without services. The UI must meet WCAG 2.1 AA in two viewports.

## Decision

Use Vitest in the Node environment for unit tests, sharing the Vite and Astro
configuration through `getViteConfig`. Use Playwright with Chromium for
end-to-end tests against the production build and a real local API seeded from
`tests/e2e/fixtures/seed.sql`, never a mocked API. Run `@axe-core/playwright`
with the WCAG 2.0 and 2.1 A and AA tags on every page in both viewports.
Scenarios that need another API configuration run as separate tagged projects
or configurations. The local API raises its login rate limit so one loopback
address can run the suite.

## Consequences

CI runs only the unit tests. End-to-end runs are local, need a reseeded
database for each run and outbound HTTPS to Cloudflare's test widget. The suite
runs with one worker because several tests share seeded users.
