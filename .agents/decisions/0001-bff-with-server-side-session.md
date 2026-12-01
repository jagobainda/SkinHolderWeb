# 0001 BFF with server-side session

## Status

Accepted.

## Context

The web must show the user's portfolio statistics through SkinHolderAPI. The
API's `docs/auth.md` (SkinHolderAPI repository) defines short-lived access
tokens and rotating refresh tokens; a token held by the browser would be exposed
to XSS and extensions.

## Decision

The Astro server is a BFF. It keeps the token pair in its server session and
calls the API over localhost. The browser holds only the `__Host-` session
cookie and calls only the site's own `/api/*` endpoints.

## Consequences

- The browser never stores or sees API tokens.
- The Astro server owns refresh, retry, logout and CSRF checks.
- The session cookie becomes a credential of the BFF; its attributes and session
  revocation mitigate that risk.
