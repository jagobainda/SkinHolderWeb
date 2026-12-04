# 0003 Keep the private app out of search indexes

## Status

Accepted.

## Context

SkinHolderWeb shows signed-in users their portfolio statistics. The app has no pages intended
for public discovery or social sharing.

## Decision

Disallow crawling in `robots.txt` and include `noindex, nofollow` in the shared HTML layout.
Omit the sitemap, canonical URLs, social metadata and Open Graph images.

## Consequences

- Public search and social discovery are outside the app's publishing workflow.
- All HTML pages, including the 404 page, inherit the robots directive.
