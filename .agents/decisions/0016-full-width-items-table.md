# 0016 Full-width Items page and table stacked below xl

## Status

Accepted. [0017](0017-items-rows-by-height.md) sets how many rows the table shows from `xl`.

## Context

The Items holdings table has nine columns. Inside the `1520px` page container it left empty bands at
`1920px`, capped item names at `240px` with free space in the row, and between `768px` and about
`1150px` its numeric columns alone were wider than the card, so the table scrolled horizontally. The
other pages read well inside the capped container.

## Decision

- `AppLayout` accepts `fullWidth`, which adds `max-w-none` to the header container and `<main>`. Only
  `ItemsPage` passes it, so the bar and the content reach `--page-margin` at every width.
- `DataTable` accepts `stackedBreakpoint` (`md` by default, `xl` for Items). Stacked rows are the
  Tailwind utility `data-table-stacked`, applied as `max-md:` or `max-xl:` so one rule set serves both
  breakpoints. From `md`, stacked rows place their fields in auto-fill grid columns of at least `13rem`
  under the full-width first cell, which only the `xl` variant reaches.
- In table mode the Items name column takes `30%` of the table with `max-width: 0`, so it truncates only
  when the row has no room and the other columns share the rest. Stacked names wrap instead of truncating.
- While the Items table is stacked, its header row is `invisible`, so the hidden sort buttons leave the tab
  order and the accessibility tree; the sort `Select` and direction button replace them and each cell keeps
  its `data-label`.

## Consequences

- `/items` has no horizontal scroll from `390px` and no side bands at `1920px`; between `768px` and
  `1279px` the page scrolls vertically, while `1440×900` still fits without document scroll.
- Other pages keep the `1520px` container. Registros stacks below `xl` as described in [0017](0017-items-rows-by-height.md).
  The remaining tables stack below `md`. Stacked rows on every table are `20px` apart, as `ui.md` requires.
