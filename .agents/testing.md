# Testing

## Test pyramid

| Layer              | Tool                                     | Location                          | Runs in CI |
| ------------------ | ---------------------------------------- | --------------------------------- | ---------- |
| Unit               | Vitest (Node environment)                | `src/**/*.test.ts`, `tests/unit`  | Yes        |
| End-to-end         | Playwright (Chromium) with the real API  | `tests/e2e`                       | No         |
| Accessibility      | `@axe-core/playwright` inside Playwright | `tests/e2e/accessibility.spec.ts` | No         |
| Visual screenshots | Playwright, not assertions               | `tests/e2e/screenshots.spec.ts`   | No         |

Unit tests cover pure logic, the BFF modules with mocked `fetch` and SSR rendering of charts. They use
the recorded API responses in `tests/fixtures/api/`. [ADR 0007](decisions/0007-test-stack.md)

On Windows, run Vitest from a path with an uppercase drive letter such as `C:\...`. A lowercase
drive letter such as `c:\...` can cause Vitest to fail with `failed to find the current suite`.

The end-to-end suite drives the production build against a local SkinHolderAPI and PostgreSQL 18. It does not
run in CI because it needs both services, the seeded database and outbound HTTPS to Cloudflare for
the Turnstile test widget and Siteverify.

## Local API for end-to-end tests

Use only disposable local data. The four test users exist only in `tests/e2e/fixtures/seed.sql`, and
their passwords in `tests/e2e/fixtures/users.ts` are not used anywhere else. Never point the suite at
a shared or production database. Paths below assume the sibling `SkinHolderAPI` checkout.

1. Start a dedicated PostgreSQL 18 cluster in a temporary data directory initialized with
   `initdb -D <temp-dir> -U postgres --auth=trust --encoding=UTF8`, and start it bound to `127.0.0.1`
   on a free port such as `5437` with `pg_ctl -D <temp-dir> -o "-h 127.0.0.1 -p 5437" start`.
2. Create `skinholderdb` and `skinholderlog` with
   `createdb -h 127.0.0.1 -p 5437 -U postgres --encoding=UTF8 --template=template0 <db>`, then apply
   `../SkinHolderAPI/SkinHolderAPI/Utils/postgres/skinholderdb.sql` and
   `../SkinHolderAPI/SkinHolderAPI/Utils/postgres/skinholderlog.sql` with
   `psql -h 127.0.0.1 -p 5437 -U postgres -v ON_ERROR_STOP=1 --single-transaction -d <db> -f <script>`.
   This creates `skinholderdb` (v2 schema: `items(itemid, markethashname)`, `useritems` with
   `cantidad > 0` and nullable `preciomediocompra`, `registros` with nullable
   `totalsteam`/`totalcsfloat`/`totalbuff`, and `itemprecio` linked by `itemid` with snapshot
   quantity, cost and nullable market prices) and `skinholderlog` (without `skinholderlog.users`),
   including auth and stats indexes.
3. Load `tests/e2e/fixtures/seed.sql` into `skinholderdb` with `PGCLIENTENCODING=UTF8` and
   `psql -h 127.0.0.1 -p 5437 -U postgres -v ON_ERROR_STOP=1 -d skinholderdb -f tests/e2e/fixtures/seed.sql`.
   It seeds `skinholderdb` only: `web-demo` with 28 holdings (including one without
   `preciomediocompra`) and 78 registros across `steam`, `csfloat` and `buff` (with `NULL`
   prices/totals for absences, including Buff gaps for non-comparable attribution checks), `web-empty`
   with none, and `web-pass` and `web-delete` for the account mutations.
4. Create a non-superuser `LOGIN` role for the API (`NOSUPERUSER NOCREATEDB NOCREATEROLE`), set its
   password interactively with `\password <local role>` or from an environment variable (never hardcode
   it in files or commands), and grant `CONNECT` on `skinholderdb` and `skinholderlog`, plus `USAGE`
   on schema `public` and `SELECT, INSERT, UPDATE, DELETE` on all tables in schema `public` in each
   database (no `EXECUTE` or sequence privileges are needed).
5. From the SkinHolderWeb repository root, set the environment variables below and run the API command.

| Variable                               | Value                                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `ASPNETCORE_ENVIRONMENT`               | `Development`, which accepts the Turnstile test hostname and action                              |
| `ASPNETCORE_URLS`                      | `http://127.0.0.1:5071`                                                                          |
| `ConnectionStrings__DefaultConnection` | `Host=127.0.0.1;Port=5437;Database=skinholderdb;Username=<local user>;Password=<local password>` |
| `ConnectionStrings__LogConnection`     | The same connection string with `Database=skinholderlog`                                         |
| `Jwt__SigningKey`                      | A random Base64 key of at least 32 bytes generated for this machine                              |
| `Turnstile__SecretKey`                 | `1x0000000000000000000000000000000AA`, the Cloudflare test secret that passes                    |
| `Jwt__AccessTokenMinutes`              | `10`                                                                                             |
| `RateLimiting__Login__PermitLimit`     | `100`, so the suite's logins from one loopback address stay under the limit                      |
| `RateLimiting__Global__PermitLimit`    | `1000`, so the suite's page loads for one user stay under the per-user limit                     |

```powershell
dotnet run --no-launch-profile --project ../SkinHolderAPI/SkinHolderAPI/SkinHolderAPI.csproj
```

Before every run, drop and recreate `skinholderdb` and `skinholderlog`, repeat steps 2 and 3, and
re-apply the database grants from step 4. The suite changes the `web-pass` password and restores it,
and it deletes `web-delete`, so a second run against the same data fails. When finished, stop the
cluster with `pg_ctl -D <temp-dir> stop -m fast` and delete its temporary directory.

## Running the suites

Install the browser once with `npx playwright install chromium`. Playwright builds the app and starts
`node dist/server/entry.mjs` on `127.0.0.1:4310` with the Turnstile test site key, the local API,
the session directory `.data/e2e-sessions` and `TRUSTED_IP_HEADER=x-real-ip`, as in production. The
browser contexts send `x-real-ip: 127.0.0.1` through `extraHTTPHeaders` in place of nginx. A second server on `127.0.0.1:4311` points at a closed
port to render the unavailable-API page. The global setup fails with a clear message when the API
does not answer at `API_BASE_URL`.

| Command                              | API settings                                               | Covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:e2e`                   | Default table above                                        | Login, logout, filters, navigation, account mutations, CSRF, headers, CSP on login and account, cookie, empty state, motion, layout without document scroll at 1440×900 and without horizontal scroll at 390×844, /items reaching the page margins with the header aligned and without horizontal scroll from 768 to 1920 px, /items filling the card to the bottom margin with every row that fits from 1280×800 to 2560×1270 and keeping the first visible item on resize, numbered pagination and keyboard focus at both ends on /items, /registros fitting the remaining height after its summary from 1280×800 to 1920×1080 with server paging and resize anchoring, and /registros server pagination with eight rows without JavaScript, the shared spacing on every section and detail page, the content of the fit pages inside their cards from 390 to 1440 px, single top bar and breadcrumb, registro comparison, CLI session labels in both Activity tables and axe in both viewports |
| `npm run test:e2e:short-token`       | `Jwt__AccessTokenMinutes=1`                                | Transparent refresh after expiry and concurrent requests during rotation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `npm run test:e2e:turnstile-failure` | `Turnstile__SecretKey=2x0000000000000000000000000000000AA` | The failing site key `2x00000000000000000000AB` built on port 4312 and the API rejection with widget reset, on the login and on the password change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `npm run test:e2e:screenshots`       | Default table above                                        | Full-page PNGs of every page and state at 1440×900 and 390×844 in `test-results/screenshots/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

Restart the API with the listed settings and reseed the database before each scenario.

Before `npm run test:e2e:turnstile-failure`, start the API with the default settings, run
`npx playwright test --project=setup` to store the `web-demo` and `web-empty` sessions in
`.data/e2e-auth/`, then restart the API with the failing secret without reseeding. The failing secret
rejects every web sign-in, so the password-change tests reuse that session.

The scenarios are tagged `@short-token`, `@turnstile-failure` and `@screenshots`, and the default
project excludes them. Other Playwright CLI options pass through after `--`.

| Variable                      | Default                 | Use                                                         |
| ----------------------------- | ----------------------- | ----------------------------------------------------------- |
| `API_BASE_URL`                | `http://127.0.0.1:5071` | API checked by the global setup and used by the web servers |
| `E2E_BASE_URL`                | `http://127.0.0.1:4310` | Web under test; an existing server there is reused          |
| `E2E_OFFLINE_BASE_URL`        | `http://127.0.0.1:4311` | Web server without a reachable API                          |
| `E2E_FAILING_WIDGET_BASE_URL` | `http://127.0.0.1:4312` | Web server built with the failing site key                  |

## Writing end-to-end tests

- Use only data from the seed. Read passwords from `tests/e2e/fixtures/users.ts`.
- Reuse the `web-demo` and `web-empty` storage states from `auth.setup.ts`, stored in
  `.data/e2e-auth/`, for read-only tests. Sign in again for tests that end or revoke sessions, and
  give their contexts a unique user agent to find their rows in the session table.
- Wait for hydration with `waitForHydration` before interacting with islands. It uses a locator
  instead of `waitForFunction`, which the page CSP reports as `eval`.
- Click the visible label text of segmented controls. Their transparent radio inputs sit under the label text.
- Keep every test independent of the others' order. Account mutations restore their own state when possible.
