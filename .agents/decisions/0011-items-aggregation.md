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
service unavailable if the cap is exceeded, if a later page reports a different
registro, baselines or total, or if missing rows or duplicate identifiers make
the result incomplete.

## Consequences

Both the page loader and the JSON endpoint give the island the same shape.
The item detail page needs the aggregation only for cost and break-even data:
when it is unavailable, the history still renders and those fields show why
they are missing.
Each page is a separate upstream read. The API can change prices or holdings
between reads, so aggregation has no transactional snapshot guarantee.
