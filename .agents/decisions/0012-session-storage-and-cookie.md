# 0012 Resolve session storage at runtime

## Status

Accepted.

## Context

The Node adapter's default session directory is derived from the build-time
Astro cache directory. A build may run on a different host. Astro owns the
session ID and writes session state after rendering, and the filesystem driver
does not remove expired files.

## Decision

Resolve the fs-lite driver entry point from the config module URL because
Astro 7.4 resolves string specifiers relative to its Vite plugin. The driver
reads `SESSION_DIR` at runtime. Store the auth payload with an expiry derived
from `refreshTokenExpiresAt`. Keep the host-only cookie secure in all modes.
Its seven-day browser lifetime is renewed on each saved rotation. The server
enforces the actual refresh expiry.

## Consequences

Chromium accepted and resent `__Host-sh_session` with `Secure` on HTTP
localhost in the local test. Other local clients can use HTTPS if required.
Use a private, persistent runtime directory and schedule daily removal of files
older than eight days. Shared production infrastructure needs the coordination
described in [0005](0005-single-node-process.md).
