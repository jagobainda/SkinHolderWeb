# 0005 Run one Node process

## Status

Accepted.

## Context

SkinHolderAPI rotates the refresh token on every successful renewal. Simultaneous
reuse of the previous token can revoke the API session. Concurrent Astro
requests can read the same session before the first renewed pair is written.

## Decision

Run one PM2 instance in fork mode. Share each upstream refresh promise by Astro
session ID. Keep the latest rotation visible to overlapping requests until
Astro writes it, and serialize storage operations per ID through the local
filesystem driver. Standalone Node and the filesystem share the same trust boundary.

## Consequences

A shared directory alone does not coordinate refresh across workers. Scaling
requires shared session storage and a distributed lock with a fresh read of the
session and an atomic update for each rotation.
