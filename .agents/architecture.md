# Architecture

Planned stack: Astro SSR with `@astrojs/node` and React islands, scaffolded with
the owner's `/init-astro-project` skill. Until then the repository is empty and
nothing below exists yet.

The web is a read-only viewer of the logged-in user's portfolio statistics.
It is deployed on the same VPS as SkinHolderAPI and its Astro server calls the
API over localhost as a BFF: the browser never talks to the API and never sees a
token. See [0001](decisions/0001-bff-with-server-side-session.md).

The contract lives in the SkinHolderAPI repository (sibling repo): its
`docs/auth.md` (section "Web BFF (Astro 7)" and the HTTP reference) and
`docs/stats.md` (the `/stats` endpoints). Read them before touching auth or
API calls; they win over this summary.

## Binding rules

- Tokens (access and refresh) live only in the Astro server session. The
  browser receives only the Astro session cookie: `__Host-` prefix, `HttpOnly`,
  `Secure`, `SameSite=Lax`, `Path=/`, no `Domain`.
- Login is an Astro server endpoint or action that posts to the API with
  `client=web`, `deviceName` derived from the `User-Agent`, and the Turnstile
  token from the widget (`action="login"`). Regenerate the session ID after
  login.
- On every API call forward the browser `User-Agent` and overwrite
  `X-Forwarded-For` with a single client IP taken from the trusted reverse proxy.
- Refresh in middleware when less than 60 s remain on the access token, with a
  single-flight promise per session. On a `401` with a still-valid token, reuse
  the shared refresh and retry once. If refresh or retry fails, destroy the
  session and redirect to `/login`.
- React islands call only the site's own `/api/*` endpoints. The server adds the
  Bearer when forwarding to the API.
- CSRF: enable `security.checkOrigin` and also check explicitly, for every
  method except `GET`, `HEAD` and `OPTIONS` (login, logout and JSON bodies
  included): accept `Sec-Fetch-Site: same-origin`; if absent, require `Origin`
  to equal the site origin; otherwise answer `403`.
- Logout is a POST to Astro, which calls the API logout with the full refresh
  token and destroys the session.
- The viewer only reads `/stats/*` with the user's own data; do not add other
  features without an explicit request.

Build, validation and code-style docs must be added together with the scaffold.
