# Deploy SkinHolderWeb

## Topology

Run both services on one VPS. Nginx listens publicly on ports 80 and 443, redirects HTTP to HTTPS and
terminates TLS with HSTS. It proxies the web hostname to Astro on `127.0.0.1:4321`. Astro calls
SkinHolderAPI on `127.0.0.1:5071` over HTTP. Nginx also proxies `https://shapi.jagoba.dev` directly
to the API for Desktop and Android. Keep both upstream ports private.

The API owns its service configuration, secrets and database schema. Use the deployment and
configuration sections of [SkinHolderAPI's authentication contract](../../SkinHolderAPI/SkinHolderAPI/docs/auth.md)
and the migration section of [its statistics contract](../../SkinHolderAPI/SkinHolderAPI/docs/stats.md).
These paths assume sibling repository checkouts.

## Prepare the API

1. On an existing `SkinHolderDB`, check for and resolve duplicate usernames as described by the
   API before applying the pending `Utils/Migrations/001_auth.sql`. Apply
   `Utils/Migrations/002_stats_indexes.sql` once if it is pending. Apply both before starting the
   new API. For a fresh, empty database instance, `Utils/create_db_mysql.sql` includes both changes.
   The creation script drops the business and log databases if they already exist.
2. Set `ASPNETCORE_URLS=http://127.0.0.1:5071` and leave
   `ASPNETCORE_FORWARDEDHEADERS_ENABLED` unset. Supply the production signing key and database
   credentials through the API service environment as described in its authentication contract.
3. In Cloudflare, create a Turnstile widget for the web hostname `skinholder.jagoba.dev`. Give the
   public site key to the web build. Set `Turnstile__SecretKey` in the API environment only, set
   `Turnstile__AllowedHostnames__0=skinholder.jagoba.dev`. The API checks the widget action
   (`login` or `change_password`) by default through `Turnstile__VerifyAction`, which stays `true` in
   production. The API needs outbound HTTPS to Cloudflare for Siteverify. [Cloudflare hostname management](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/)
4. Start the API and check for HTTP 200 on `GET http://127.0.0.1:5071/` before starting the web.

## Build and run the web

Use Node.js 24, the version used by CI and the minimum in [package.json](../package.json). Have
PM2 installed for the deployment account. From each new release directory, install the locked
dependencies, including build tools, and supply the public site key when building.

```bash
npm ci
PUBLIC_TURNSTILE_SITE_KEY='replace-with-production-site-key' npm run build
```

`PUBLIC_TURNSTILE_SITE_KEY` is an `astro:env` client/public variable compiled into the browser bundle.
Changing it requires a new build. The production URL comes from [`SITE_URL`](../src/lib/seo.ts) and
sets Astro's `site` and HTTPS `security.allowedDomains` at build time. Rebuild if it changes.

The versioned [PM2 ecosystem file](../ecosystem.config.cjs) starts
`./dist/server/entry.mjs` as `skinholderweb` with `HOST=127.0.0.1`, `PORT=4321`, and one forked
instance. If you choose a different web port, set it in the deployed copy of the ecosystem file and
match it in nginx. PM2's ecosystem `env` takes precedence over the shell environment. One process
keeps refresh single-flight and filesystem session operations coordinated in memory. [ADR 0005](decisions/0005-single-node-process.md), [PM2 environment precedence](https://pm2.keymetrics.io/docs/usage/environment/)

Astro reads its server/secret variables from `process.env` at runtime. Export the following
settings into the PM2 app environment. For example, put these assignments in a shell-compatible
`/etc/skinholderweb/web.env` outside the release, readable only by the service account (mode
`0600`). Keep the versioned ecosystem file limited to the launch settings.

```dotenv
API_BASE_URL=http://127.0.0.1:5071
API_TIMEOUT_MS=15000
TRUSTED_IP_HEADER=x-real-ip
SESSION_DIR=/var/lib/skinholderweb/sessions
```

`API_TIMEOUT_MS` applies to each upstream call. Astro defaults to 10 seconds. The 15-second
example leaves room for the API's 10-second Siteverify timeout plus API processing. Keep
`SERVER_CERT_PATH` and `SERVER_KEY_PATH` unset so the Node adapter serves HTTP on loopback.

As the service account, start PM2 from the release directory after provisioning the
[session directory](#sessions).

```bash
set -a
. /etc/skinholderweb/web.env
set +a
pm2 start ecosystem.config.cjs --only skinholderweb
```

For startup after a reboot, run `pm2 startup` as the service account and follow PM2's generated
instruction for that account. Run `pm2 save` after the active release passes the smoke checks. Keep
the PM2 state directory private because the saved process definition includes its environment.

## Nginx

Place the example below in a file included from nginx's `http` block, such as
`/etc/nginx/conf.d/skinholder.conf`. Point the DNS records to the VPS and substitute your actual
certificate and key paths. If the API virtual host already exists, merge the forwarding and TLS
settings into it. Include the IPv6 listeners when the VPS serves IPv6. Test with `sudo nginx -t`
before running `sudo systemctl reload nginx`.

```nginx
log_format skinholder '$remote_addr [$time_local] "$request_method $uri" $status $body_bytes_sent';

map $upstream_http_x_content_type_options $skinholder_nosniff {
    "" nosniff;
    default "";
}

map $upstream_http_referrer_policy $skinholder_referrer_policy {
    "" no-referrer;
    default "";
}

map $upstream_http_x_frame_options $skinholder_frame_options {
    "" DENY;
    default "";
}

map $upstream_http_x_robots_tag $skinholder_robots_tag {
    "" "noindex, nofollow";
    default "";
}

map $upstream_http_cache_control $skinholder_cache_control {
    "" "private, no-store";
    default "";
}

server {
    listen 80;
    listen [::]:80;
    server_name skinholder.jagoba.dev;
    access_log /var/log/nginx/skinholderweb.access.log skinholder;
    return 308 https://skinholder.jagoba.dev$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name skinholder.jagoba.dev;
    ssl_certificate /etc/letsencrypt/live/skinholder.jagoba.dev/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/skinholder.jagoba.dev/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;

    access_log /var/log/nginx/skinholderweb.access.log skinholder;
    error_log /var/log/nginx/skinholderweb.error.log warn;
    add_header Strict-Transport-Security "max-age=31536000" always;
    add_header X-Content-Type-Options $skinholder_nosniff always;
    add_header Referrer-Policy $skinholder_referrer_policy always;
    add_header X-Frame-Options $skinholder_frame_options always;
    add_header X-Robots-Tag $skinholder_robots_tag always;
    add_header Cache-Control $skinholder_cache_control always;

    client_max_body_size 16k;
    client_body_buffer_size 16k;

    location / {
        proxy_pass http://127.0.0.1:4321;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Port "";
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;

        proxy_connect_timeout 3s;
        proxy_send_timeout 30s;
        proxy_read_timeout 360s;
        proxy_request_buffering on;
        proxy_buffering on;
        proxy_max_temp_file_size 0;
        proxy_cache off;
        proxy_intercept_errors off;
    }
}

server {
    listen 80;
    listen [::]:80;
    server_name shapi.jagoba.dev;
    access_log /var/log/nginx/skinholderapi.access.log skinholder;
    return 308 https://shapi.jagoba.dev$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name shapi.jagoba.dev;
    ssl_certificate /etc/letsencrypt/live/shapi.jagoba.dev/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/shapi.jagoba.dev/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;

    access_log /var/log/nginx/skinholderapi.access.log skinholder;
    error_log /var/log/nginx/skinholderapi.error.log warn;
    add_header Strict-Transport-Security "max-age=31536000" always;

    location / {
        proxy_pass http://127.0.0.1:5071;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_cache off;
    }
}
```

Nginx overwrites both address headers on web requests. With `TRUSTED_IP_HEADER=x-real-ip`, Astro
validates one IP and forwards it to the API in `X-Forwarded-For`. A production build started
without `TRUSTED_IP_HEADER` refuses every API call with a generic 500 and logs the missing setting.
`client_max_body_size 16k` matches the adapter's `bodySizeLimit` of 16 KiB in
[astro.config.mjs](../astro.config.mjs), which the JSON endpoints also enforce. For native clients nginx supplies
that header directly to the API. The web hostname and forwarded scheme also determine the HTTPS
origin Astro uses for CSRF checks. [ADR 0004](decisions/0004-client-ip-from-trusted-proxy.md)

The standalone adapter serves static assets before middleware, so nginx adds baseline headers when
the upstream did not supply them. The same fallback covers proxy errors and early Astro rejections,
such as the origin check's 403: a response without `Cache-Control` gets `private, no-store`. Astro
owns the application CSP and cache policy, including Turnstile's exception on `/login` and `/cuenta` and
`private, no-store` on middleware responses. The adapter sends immutable caching for `/_astro/`
assets, so the fallback does not apply to them. Keep shared caches off for HTML and application
endpoints. [ADR 0013](decisions/0013-csp.md), [nginx response headers](https://nginx.org/en/docs/http/ngx_http_headers_module.html)

The read timeout allows up to 20 sequential inventory fetches at the example API timeout, with
headroom for refresh and retry. Review it when changing `API_TIMEOUT_MS`. The send timeout covers
writing the buffered request to Astro, and the connect timeout covers the loopback connection.
Response buffering stays enabled with disk spill disabled for the web. [nginx proxy directives](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_read_timeout)

### Cloudflare proxy mode

Use Full (strict) TLS. Add the following include inside each proxied HTTPS `server` block. Use
nginx with the real IP module. A DNS-only host can keep the direct nginx configuration above.
[Cloudflare Full (strict)](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/), [nginx real IP module](https://nginx.org/en/docs/http/ngx_http_realip_module.html)

```nginx
include /etc/nginx/skinholder-cloudflare-realip.conf;
real_ip_header CF-Connecting-IP;
```

Populate the include with one `set_real_ip_from` directive per official IPv4 and IPv6 CIDR. The
following two lines show the format. Use the full current list, keep it updated, and run
`nginx -t` before reloading after changes. Nginx uses `CF-Connecting-IP` only from a listed peer
and then forwards the resolved `$remote_addr`. [Cloudflare's official IP ranges](https://www.cloudflare.com/ips/)

```nginx
set_real_ip_from 173.245.48.0/20;
set_real_ip_from 2400:cb00::/32;
```

Check that Cloudflare preserves the origin's private caching policy and emits only one HSTS
header. Check the largest expected portfolio through the edge because Cloudflare's read timeout
can be shorter than nginx's. [Cloudflare proxy timeout](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-524/)

## Sessions

Create an absolute session directory owned by the web service account, with mode `0700` and
outside the release directories. The account name below matches the example deployment.

```bash
sudo install -d -o skinholderweb -g skinholderweb -m 0700 /var/lib/skinholderweb/sessions
```

Astro expires the auth payload using the API's refresh expiry. It leaves expired files on disk.
The API's web sessions have a seven-day idle limit and a 30-day absolute limit by default. Each
successful rotation writes the session and updates its file mtime, so the idle limit is the basis
for cleanup. GNU `find -mtime +8` matches files at least nine full days old, leaving room beyond
the seven-day idle limit. If the API's web idle limit changes, review the cleanup threshold and
the web cookie lifetime together. Add this to the service account's crontab, using the same
absolute path as `SESSION_DIR`. [ADR 0012](decisions/0012-session-storage-and-cookie.md)

```cron
15 3 * * * /usr/bin/find /var/lib/skinholderweb/sessions -type f -mtime +8 -delete
```

Valid persisted sessions survive a web redeploy when the hostname and session directory stay the
same. A restart loses in-flight refresh state. A user whose API token rotated just before the
server saved it may need to sign in again. On a domain change, update DNS, nginx, `SITE_URL`, the
widget and the API's allowed Turnstile hostname, then rebuild the web. The host-only
`__Host-sh_session` cookie stays with the old hostname, so users sign in again on the new one.

## Smoke checks and logs

Use a signed-out client for the HTTP probes. The API's `GET /` and the web's `GET /login` should
return 200. Both are liveness probes. Exercise authenticated statistics below to check that the API
can reach the database. Neither service exposes a dedicated health endpoint.

```bash
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5071/
curl -sS -o /dev/null -w '%{http_code}\n' https://shapi.jagoba.dev/
curl -sS -o /dev/null -w '%{http_code}\n' https://skinholder.jagoba.dev/login
curl -sS -o /dev/null -w '%{http_code}\n' https://skinholder.jagoba.dev/api/stats/summary
```

The last request should return 401. Check each public HTTP hostname redirects to HTTPS and that
HTTPS responses carry HSTS. Check `/login` for one CSP with the Turnstile origin and
`/favicon.ico` for the baseline headers. In a browser, sign in with a real Turnstile challenge and
a test account with portfolio data. Check authenticated navigation, statistics and Account. The
browser's same-origin JSON endpoints also serve these checks.

Record `lastUsedAt` for the current web session in the browser's
`GET /api/account/sessions` response, which comes from the API's `GET /auth/sessions`. With the
default 10-minute access token lifetime, wait 10 minutes from login without sending requests, then
load an authenticated stats view. Confirm it loads and that the same session's `lastUsedAt`
advanced. Logout should send the browser to `/login` and return subsequent signed-out stats
requests to 401.

Review `pm2 status` and `pm2 logs skinholderweb --lines 50 --nostream`, plus nginx's access and
error logs. The example access log records the path without query strings. Keep credentials,
tokens, cookies, authorization headers and bodies that carry them out of application and proxy
logs. Keep production debug logging disabled.
Astro's session removal errors can include the session ID. Treat it as a cookie credential and
redact it before forwarding or sharing logs.

## Update and roll back

Build the new version in a separate release directory before stopping the active process.
Keep the previous release, including its build and dependencies, ready for rollback.
For changes to the runtime environment of the same release, source the environment file again
and run `pm2 restart ecosystem.config.cjs --only skinholderweb --update-env` from that release.
Expect a short interruption in fork mode. PM2's zero-downtime reload is a cluster-mode feature.
[PM2 reload behavior](https://pm2.keymetrics.io/docs/usage/cluster-mode/#reload)

When switching release directories, run `pm2 delete skinholderweb` to remove the old process
entry and start from the new release directory as above with the same `SESSION_DIR`. This replaces
the recorded script path and working directory and keeps one worker active at a time. For a web
rollback, repeat the stop and start from the previous release with that same directory and a
compatible API. Rerun the smoke checks and `pm2 save` after either switch.

## Deployment checklist

- [ ] Pending API migrations applied and API serving HTTP 200 on loopback.
- [ ] Node.js 24 build uses the production Turnstile site key and matching `SITE_URL`.
- [ ] PM2 runs one fork and both service ports are bound to loopback.
- [ ] Persistent session directory has mode `0700` and the daily cleanup is scheduled.
- [ ] Nginx config passes `nginx -t`. Both HTTPS hosts forward to the correct services and overwrite the client address headers they use.
- [ ] Public redirects, HSTS, app CSP, static headers and private cache policy verified.
- [ ] Real Turnstile login, authenticated navigation and data, refresh and logout verified.
- [ ] PM2 and proxy logs checked for credential exposure and the active process list saved.
- [ ] Previous web release is available and can reuse the same session directory.
