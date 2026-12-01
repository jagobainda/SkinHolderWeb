# 0011 Aggregate inventory pages in the BFF

## Status

Accepted.

## Context

The Items view filters and sorts the complete collection in the browser. The
upstream endpoint paginates holdings separately from portfolio-wide position
totals and caps each page at 100.

## Decision

Start at page one and fetch upstream pages of 100 sequentially. Limit a single
request to 20 pages or 2,000 holdings. Keep the portfolio-wide data from the
first response and return the combined holdings as a single page. Return
service unavailable if the cap is exceeded or if changed totals, missing rows
or duplicate identifiers make the result incomplete.

## Consequences

Both the page loader and the JSON endpoint give the island the same shape.
Each page is a separate upstream read. The API can change prices or holdings
between reads, so aggregation has no transactional snapshot guarantee.
