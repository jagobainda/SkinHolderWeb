# 0004 Read the client IP from the trusted proxy

## Status

Accepted.

## Context

The Node adapter uses the socket address unless the request host matches
`security.allowedDomains`. A match allows it to use the first address in
`X-Forwarded-For`. Host validation checks the forwarded origin against the
configured domain. It does not authenticate the immediate TCP peer. SkinHolderAPI
uses the forwarded client address for rate limiting, Turnstile and session metadata.

## Decision

Bind Astro to `127.0.0.1` and set `TRUSTED_IP_HEADER=x-real-ip` behind nginx.
Nginx overwrites `X-Real-IP` and `X-Forwarded-For` with its resolved client
address. The BFF checks the configured header with Node's `isIP` and sends
one address in its own `X-Forwarded-For`. A missing or invalid required
header fails the request. A production build without `TRUSTED_IP_HEADER`
fails closed: it answers a generic 500 without calling the API and logs that
the setting is missing. Only development uses the adapter's client address,
with the localhost origin outside the trusted domain list.

## Consequences

The trust boundary is the loopback binding and proxy configuration. Exposing
Astro directly or allowing nginx to preserve client-supplied forwarding headers
would let clients falsify addresses. If nginx sits behind Cloudflare, configure
its real IP module to trust Cloudflare's networks before using the resolved address.
