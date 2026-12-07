# Architecture

SkinHolderWeb uses Astro SSR with `@astrojs/node` in standalone mode and React islands. Routes
render on demand. [ADR 0002](decisions/0002-server-output.md)

The statistics viewer reads the signed-in user's portfolio. The account section covers account
information, listing and revoking active sessions, signing out on all devices, changing the
password and deleting the account.

Astro runs on the same VPS as SkinHolderAPI and calls it over loopback as a backend for the
frontend (BFF). The browser sends application requests to Astro using the web session cookie.
Astro keeps the API credentials in its server-side session and makes the upstream requests.
[ADR 0001](decisions/0001-bff-with-server-side-session.md)

The contract lives in the SkinHolderAPI repository (sibling repo): its
`docs/auth.md` (section "Web BFF (Astro 7)" and the HTTP reference) and
`docs/stats.md` (the `/stats` endpoints). Under contract v2, the active markets
are `steam`, `csfloat` and `buff` (plus `all` in filters) and absent monetary
amounts—including optional holding `averagePurchasePrice`, `HoldingDto.invested`,
`breakEven`, `StatsSummaryDto.invested`, `EvolutionDto.investedLine` and
per-registro `EvolutionPointDto.invested`—arrive as `null` rather than `0`.
Read those docs before touching auth or API calls; they win over this summary.

## Routes

- Pages, in navigation order from `src/lib/navigation.ts`: `/` (`01 Resumen`), `/items` and
  `/items/[itemId]` (`02 Items`), `/movimientos` (`03`), `/composicion` (`04`), `/registros` and
  `/registros/[registroId]` (`05`), `/actividad` (`06`) and `/cuenta` (`07`). Also `/login` and
  the 404 and 500 pages.
- Session endpoints: `POST /auth/login` and `POST /auth/logout`.
- Statistics endpoints, all `GET` under `/api/stats/`: `summary`, `evolution` (`market`, `from`,
  `to`), `items`, `items/[itemId]/history`, `movers`, `composition`, `registros`,
  `registros/[registroId]`, `attribution` and `activity`.
- Account endpoints under `/api/account`: `DELETE /api/account`, `GET me`, `GET settings`,
  `PUT password` (optional `turnstileToken`, at most 2048 characters), `GET sessions`,
  `DELETE sessions/[sessionId]` and `POST logout-all`.

## Request flow

SSR loaders and explicit same-origin `/api/*` JSON endpoints share the API client and query schemas.
TypeScript API DTOs follow the C# records. Use the same bounded portfolio aggregation for the
Items loader and its JSON endpoint. [ADR 0006](decisions/0006-api-types.md), [ADR 0011](decisions/0011-items-aggregation.md)

One Node process coordinates refreshes and filesystem session writes. The BFF validates the client
IP supplied by nginx and takes the HTTPS origin from Astro's allowed-domain configuration.
[ADR 0004](decisions/0004-client-ip-from-trusted-proxy.md), [ADR 0005](decisions/0005-single-node-process.md),
[ADR 0012](decisions/0012-session-storage-and-cookie.md)

The middleware checks CSRF and authentication, exposes the authenticated user to pages and applies
private, no-store caching and security headers. An unavailable API produces a 503 with the shared
error page for HTML requests and a JSON error for API endpoints. Astro generates the production
CSP. Only `/login` and `/cuenta` add the Turnstile origins, through `allowTurnstile` in
`src/lib/csp.ts`. The widget loader, `useTurnstile` and `TurnstileField` live in
`src/lib/client/turnstile.tsx` and serve both forms. [ADR 0013](decisions/0013-csp.md)

## Binding rules

- Tokens (access and refresh) live only in the Astro server session. The
  browser receives only the Astro session cookie: `__Host-` prefix, `HttpOnly`,
  `Secure`, `SameSite=Lax`, `Path=/`, no `Domain`.
- Login is an Astro server endpoint that posts to the API with
  `client=web`, `deviceName` derived from the `User-Agent`, and the Turnstile
  token from the widget (`action="login"`). Regenerate the session ID after
  login.
- The password change forwards the Turnstile token from the widget
  (`action="change_password"`) as `turnstileToken`. The API requires it for web
  sessions.
- On every API call forward the browser `User-Agent` and overwrite
  `X-Forwarded-For` with a single client IP taken from the trusted reverse proxy.
- Refresh in middleware when less than 60 s remain on the access token, with a
  single-flight promise per session. On a `401`, reuse the shared refresh,
  reloading the stored session first so a rotated refresh token is never sent
  again, and retry once. If the refresh of a still-valid token fails or the
  retry returns `401`, destroy the session; other retry errors reach the caller
  with their status and `Retry-After`. Upstream refresh and logout calls use
  only the API timeout, so a closed browser request cannot cancel a rotation
  shared by other requests. For an expired session, redirect pages to `/login` and return
  401 to islands so their client can redirect. When proactive refresh fails
  because of upstream unavailability or a rate limit, keep the session and use
  the access token while it is valid. Return 503 once it has expired.
- React islands call the site's own `/api/*` endpoints for statistics and account
  requests. The login island posts to the site's `/auth/login` endpoint. The server
  adds the Bearer token to authenticated requests to the API.
- CSRF: enable `security.checkOrigin` and also check explicitly, for every
  method except `GET`, `HEAD` and `OPTIONS` (login, logout and JSON bodies
  included): accept `Sec-Fetch-Site: same-origin`; if absent, require `Origin`
  to equal the site origin; otherwise answer `403`.
- Logout is a POST to Astro, which calls the API logout with the full refresh
  token and destroys the session.
- Read only the signed-in user's own data from `/stats/*`. Limit other API calls
  to the login, session and account operations described above; full-catalog
  browsing, holding mutations and registro creation belong to Desktop and
  Android. Adding features requires an explicit request.
