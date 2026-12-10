# 0017 Items shows as many rows as fit the window

## Status

Accepted. Complements [0016](0016-full-width-items-table.md).

## Context

Items always showed eight rows. Its card ended halfway down at `1920×1080` and above, and at `1280×800`
the document scrolled.

## Decision

- From `xl` the Items card always ends at the bottom margin and the number of rows per page comes from
  the height of its rows area. There is no internal scroll and the pagination sits at the bottom.
- The rows area uses `flex-basis: 0` with a minimum height of three rows, so its height depends on the
  window and never on the rows inside it. A `ResizeObserver` and `computeRowsPerPage` read the header,
  row and pagination heights from the DOM, so the result is the same for any current row count and
  cannot oscillate. The measured first row can be up to 1 px shorter than the rest because of the
  collapsed borders, so its height is rounded up past the next pixel. In a shorter window the document
  scrolls.
- The section stores the index of the first visible item instead of the page, so the page that contains
  it is shown when the row count changes.
- The server does not know the height, and the CSP forbids a measured inline `style`. It renders
  `ITEMS_PAGE_SIZE` (8) rows, clipped by the table container, and `useLayoutEffect` sets the exact number
  on hydration. Below `xl` the stacked table keeps 8 rows.

## Consequences

- On a tall window rows appear after hydration; nothing above them moves.
- The table container needs `position: relative` besides `overflow-y: hidden`, or its absolutely
  positioned screen-reader texts would extend the document.
- At `1440×900` the page shows seven rows with the shared spacing of [ui.md](../ui.md).
