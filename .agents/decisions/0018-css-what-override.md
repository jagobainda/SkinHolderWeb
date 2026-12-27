# 0018 Override the versions of css-what and css-select

## Status

Accepted.

## Context

`npm audit` reports vulnerabilities in `css-what` 7, which reaches the project through `astro` and
`svgo`. Version 8.1.0 fixes them, but the latest `svgo` (4.1.0) and its `css-select` still require
version 7, and `npm audit fix --force` would downgrade Astro.

`npm audit` also reports high severity vulnerabilities in `domutils` up to 4.0.2, which `css-select` 6
brings in. `css-select` 7.0.0 accepts the fixed versions of `domutils`, but `svgo` still requires
`css-select` 6.

## Decision

`package.json` overrides `css-what` with `^8.1.0` and `css-select` with `^7.0.0` for every dependency.

## Consequences

- `svgo` runs with major versions it does not declare. The risk is low: Astro only loads `svgo` for
  its optional SVG optimizer, which the project does not use.
- Remove each override when `svgo` no longer needs it and `npm audit` stays clean without it.
  Dependabot does not report that they are no longer needed.
