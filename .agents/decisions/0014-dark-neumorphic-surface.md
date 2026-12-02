# 0014 Dark neumorphic surface on the brand palette and Manrope

## Status

Accepted. Builds on [0008](0008-dark-palette-and-market-colors.md).

## Context

The visual layer moved from Swiss Design to Neumorphism (Soft UI) while keeping Apple Motion. The reference style is light (`#E4E7EC` surface, blue accent, Poppins), but SkinHolder keeps its dark brand palette and lime accent, already validated for contrast and color vision in ADR 0008. Two questions remained:

1. Neumorphism needs a highlight lighter than the surface and a shadow darker than it. On `#1C1C1C` there is little room below, so the shadow pair has to be tuned for the relief to stay visible.
2. The Poppins `latin` subset ships no OpenType features, so it has no `tnum` tabular figures for the tables and KPIs.

## Decision

- Keep every color token of ADR 0008 unchanged, including text, accent, delta and market colors and their contrast table.
- Use `--color-paper` `#1C1C1C` as the single material for page, cards, controls and dialogs, with the shadow pair `#0D0D0D` (bottom-right) and `#2B2B2B` (top-left). Under `prefers-contrast: more` the dark shadow becomes `#000000` and controls get a visible edge.
- Separate table rows with an engraved groove (`#0D0D0D` line over a `#2B2B2B` highlight) instead of the `--color-rule` divider.
- Use Manrope variable, one of the reference style's listed alternatives to Poppins, because it is geometric and rounded and its `latin` subset includes `tnum`.

## Consequences

- All text and chart contrast guarantees of ADR 0008 still hold, because text and marks sit on the same `#1C1C1C`.
- Neumorphic shapes stay well below `3:1` against the page by design. Controls are identified by text, icon, lime accent state and a `1px` field edge, never by shadow alone.
- The relief is subtler than on a light surface; increasing it means lightening `--shadow-light`, not changing the brand colors.
