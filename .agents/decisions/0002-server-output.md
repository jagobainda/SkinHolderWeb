# 0002 Render routes on the server

## Status

Accepted.

## Context

Most routes require authentication. The middleware needs to set security and cache headers
for every request, including requests to unknown routes.

## Decision

Use Astro's `output: "server"` with the standalone Node adapter. Render every route on demand.

## Consequences

- All pages use request-time rendering.
- The 404 page also passes through the middleware.
