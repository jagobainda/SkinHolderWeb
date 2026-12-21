# 0017 Items and Registros show as many rows as fit the window

## Status

Accepted. Complements [0016](0016-full-width-items-table.md).

## Context

Items always showed eight rows. Its card ended halfway down at `1920×1080` and above, and at `1280×800`
the document scrolled. Registros had the same fixed page size, with a summary card above the table.

## Decision

- From `xl` each grid fills the remaining space down to the bottom margin, with the Registros summary above
  its grid. The rows area sets the page size, and the pagination sits at the bottom without an internal scrollbar.
- The rows area uses `flex-basis: 0` with a minimum height of three rows, so its height depends on the
  window and never on the rows inside it. A `ResizeObserver` and `computeRowsPerPage` read the header,
  row and pagination heights from the DOM, so the result is the same for any current row count and
  cannot oscillate. The measured first row can be up to 1 px shorter than the rest because of the
  collapsed borders, so its height is rounded up past the next pixel. In a shorter window the document
  scrolls.
- Both grids anchor resizing to the first row of the last explicitly selected page. The new page contains that
  index. Registros requests a new page from the BFF when the measured integer size changes, capped at 100.
- SSR renders eight rows. Items clips the rows area from `xl` and sizes its local slice on hydration.
  Registros keeps all server-rendered rows available without JavaScript and fits the card after hydration.
  Below `xl` both tables stack and paginate with eight rows.
- The grids share the pagination component. Items uses buttons. Registros uses links and handles ordinary
  clicks in the island once hydrated. The public `page` parameter always counts pages of eight rows and does
  not expose a public `pageSize`. Links and client navigation map the target's first row to that eight-row
  page, and resizing keeps the URL. Because the URL always encodes eight-row blocks, when JavaScript runs with
  a measured row count other than eight it cannot reproduce the exact adapted page: reloading or opening a
  link in another tab preserves only the first row of the mapped eight-row block (which then adapts to the
  viewport), and at some viewport heights adjacent controls such as Next can point to the same `?page=N` URL.

## Consequences

- On a tall window rows appear after hydration; nothing above them moves.
- The table container needs `position: relative` besides `overflow-y: hidden`, or its absolutely
  positioned screen-reader texts would extend the document.
- At `1440×900` the page shows seven rows with the shared spacing of [ui.md](../ui.md).
