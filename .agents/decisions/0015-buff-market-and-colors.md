# 0015 Steam, CSFloat and Buff markets and Buff data color

## Status

Accepted. Supersedes the market set and market color selection of [0008](0008-dark-palette-and-market-colors.md).

## Context

API contract v2 defines three active markets in order: `steam`, `csfloat` and `buff`, removing the previously retired market from the database, DTOs, filters, UI, fixtures and documentation. Buff needs a dark-theme data color shared across Desktop, Android and Web that passes WCAG 2.1 AA on both `--color-paper` (`#1C1C1C`) and `--color-surface` (`#252525`) and remains distinct from Steam (`#36B368`), CSFloat (`#DCDCDC`), the lime accent (`#B8D600`), semantic deltas (`#81C784`, `#FF6B6B`) and the invested baseline (`#9A9A9A`).

## Decision

- Use the ordered market set `steam`, `csfloat`, `buff` across TypeScript types, Zod query schemas, filter controls, tables, charts and fixtures. Invalid market query values return `400` on `/api/stats/*` endpoints and fall back to `all` on page URLs.
- Render every market with `MarketLabel` (swatch + plain text name: `Steam`, `CSFloat`, `Buff`) without market-specific historical or closure logic.
- Define `--color-market-buff` as `#9B7BF0` (violet; OKLCH `L = 0.665`, `C = 0.169`) and `.swatch-buff` in `src/styles/global.css`, retaining `--color-market-steam` (`#36B368`) and `--color-market-csfloat` (`#DCDCDC`) from ADR 0008.
- Validated visual metrics for `#9B7BF0`:
    - Contrast: `5.26:1` on `#1C1C1C` (`--color-paper`) and `4.73:1` on `#252525` (`--color-surface`), passing WCAG 2.1 AA (`4.5:1`) at all text and UI sizes.
    - Normal-vision separation: OKLab `ΔE × 100 >= 17.1` against Steam, CSFloat, accent, positive, negative and invested.
    - Tritanopia separation: `ΔE 12.5` against Steam and `ΔE 4.7` against the invested baseline (`#9A9A9A`); the invested baseline compensates through its dashed stroke and explicit `≈` approximation label.
- Color is never the sole carrier of meaning: markets always pair swatch + name, missing monetary amounts (`null`) always render as `—` with an accessible reason, and approximate baselines pair dashed stroke + `≈`.

## Consequences

- All three SkinHolder clients share one validated market color for Buff while preserving all non-market palette and neumorphic surface guarantees from ADR 0008 and ADR 0014.
- Following the 2026-12-07 user decision on contract §4, `StatsSummaryDto.invested`, `EvolutionDto.investedLine` and per-registro `EvolutionPointDto.invested` are aligned with the nullable SkinHolderAPI DTOs, plotting invested as a stepped dashed series with gaps on `null` and showing `≈` only when `isApproximation` is `true`.
- Any future change to market colors requires re-validating contrast against `#1C1C1C` and `#252525` and OKLab separation under normal vision and CVD.
