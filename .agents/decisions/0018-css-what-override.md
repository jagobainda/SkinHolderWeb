# 0018 Override the version of css-what

## Status

Accepted.

## Context

`npm audit` reports vulnerabilities in `css-what` 7, which reaches the project through `astro` and
`svgo`. Version 8.1.0 fixes them, but the latest `svgo` (4.1.0) and its `css-select` still require
version 7, and `npm audit fix --force` would downgrade Astro.

## Decision

`package.json` overrides `css-what` with `^8.1.0` for every dependency.

## Consequences

- `svgo` runs with a major version it does not declare. The risk is low: Astro only loads `svgo` for
  its optional SVG optimizer, which the project does not use.
- Remove the override when `svgo` no longer needs it and `npm audit` stays clean without it.
  Dependabot does not report that it is no longer needed.
