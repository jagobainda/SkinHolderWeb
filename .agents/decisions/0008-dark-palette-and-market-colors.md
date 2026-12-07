# 0008 Dark palette and market data colors

## Status

Accepted for the base dark palette and semantic tokens. Market set and market colors superseded by [0015](0015-buff-market-and-colors.md). The neumorphic surface built on this palette is described in [0014](0014-dark-neumorphic-surface.md).

## Context

SkinHolderWeb combines Swiss Design (strict typography, zero radius, no shadows, single brand accent) with SkinHolder's dark brand palette (`#1C1C1C` paper, `#252525` surface, `#333333` rule, `#B8D600` lime accent). Three issues appeared when validating the starting palette from SkinHolderDesktop against WCAG 2.1 AA and the `dataviz` dark-mode validator:

1. Secondary text `#888888` only reaches `4.32:1` on `#252525`, failing WCAG AA (`4.5:1`) for 11–13 px metadata and table headers.
2. Danger `#FF4444` sits at `4.50:1` (borderline) on `#252525`, and `#E0E0E0` text on `#CC3333` only reaches `3.89:1`.
3. Desktop Steam green (`#59BF40`) sits outside the dark-mode OKLCH lightness band (`L = 0.718` vs `0.48–0.70`) and fails the normal-vision separation floor against the `#B8D600` lime accent (`ΔE = 12.7 < 15.0` in OKLab ×100).
4. Desktop CSFloat uses `#4A4A4A` / `#FFFFFF`; `#4A4A4A` is illegible on `#1C1C1C`.

## Decision

Adopt the validated dark token set in `src/styles/global.css`:

- Adjust `--color-muted` to `#9A9A9A` (`6.06:1` on paper, `5.45:1` on surface).
- Adjust `--color-danger` and `--color-negative` to `#FF6B6B` (already used in Desktop login and Android error states; `6.14:1` on paper, `5.52:1` on surface). Keep `--color-danger-strong: #CC3333` strictly paired with `--color-on-danger: #FFFFFF` (`5.14:1`).
- Keep `--color-accent: #B8D600` and `--color-accent-strong: #7A9000` paired with `--color-on-accent: #111111` (`11.38:1` on accent, `5.23:1` on strong accent).
- Use dedicated semantic delta tokens `--color-positive: #81C784` (`8.47:1` on paper, `7.62:1` on surface) and `--color-negative: #FF6B6B`, distinct from market colors and always paired with an explicit sign (`+`/`−`), directional icon and accessible text.
- Adjust `--color-market-steam` from `#59BF40` to `#36B368` (emerald green inside OKLCH `L 0.48–0.70`, raising separation vs `#B8D600` to `ΔE 17.9` normal / `14.4` protan).
- Keep `--color-market-gamerpay` at `#019EFF` (`5.95:1` on paper, `5.35:1` on surface).
- Define `--color-market-csfloat` as `#DCDCDC` (light silver-white derivative of Desktop's `#4A4A4A/#FFFFFF`, `12.43:1` on paper, `11.18:1` on surface). It is intentionally achromatic to preserve CSFloat's brand identity without introducing a fourth competing hue; it clears CVD (`ΔE 19.7`), normal-vision (`ΔE 24.5`), and contrast (`12.43:1`) gates.
- Define `--color-invested` and `--color-series-neutral` as `#9A9A9A`. In charts, the invested baseline is always rendered with a dashed stroke and an explicit `≈` approximation label so its `ΔE 6.2` deutan floor against Steam has mandatory secondary encoding.

### WCAG 2.1 AA contrast table

| Foreground                                      | Background                        | WCAG ratio | APCA Lc | AA (4.5:1) |
| ----------------------------------------------- | --------------------------------- | ---------: | ------: | ---------- |
| `--color-ink` `#E0E0E0`                         | `--color-paper` `#1C1C1C`         |    12.91:1 |   -86.3 | Pass       |
| `--color-ink` `#E0E0E0`                         | `--color-surface` `#252525`       |    11.61:1 |   -85.0 | Pass       |
| `--color-ink-soft` `#DDDDDD`                    | `--color-paper` `#1C1C1C`         |    12.55:1 |   -84.4 | Pass       |
| `--color-ink-soft` `#DDDDDD`                    | `--color-surface` `#252525`       |    11.29:1 |   -83.1 | Pass       |
| `--color-muted` `#9A9A9A`                       | `--color-paper` `#1C1C1C`         |     6.06:1 |   -46.1 | Pass       |
| `--color-muted` `#9A9A9A`                       | `--color-surface` `#252525`       |     5.45:1 |   -44.8 | Pass       |
| `--color-on-accent` `#111111`                   | `--color-accent` `#B8D600`        |    11.38:1 |   +74.3 | Pass       |
| `--color-on-accent` `#111111`                   | `--color-accent-strong` `#7A9000` |     5.23:1 |   +39.9 | Pass       |
| `--color-accent` `#B8D600`                      | `--color-paper` `#1C1C1C`         |    10.27:1 |   -72.5 | Pass       |
| `--color-accent` `#B8D600`                      | `--color-surface` `#252525`       |     9.24:1 |   -71.1 | Pass       |
| `--color-danger` / `--color-negative` `#FF6B6B` | `--color-paper` `#1C1C1C`         |     6.14:1 |   -47.5 | Pass       |
| `--color-danger` / `--color-negative` `#FF6B6B` | `--color-surface` `#252525`       |     5.52:1 |   -46.2 | Pass       |
| `--color-on-accent` `#111111`                   | `--color-danger` `#FF6B6B`        |     6.80:1 |   +50.6 | Pass       |
| `--color-on-danger` `#FFFFFF`                   | `--color-danger-strong` `#CC3333` |     5.14:1 |   -79.4 | Pass       |
| `--color-positive` `#81C784`                    | `--color-paper` `#1C1C1C`         |     8.47:1 |   -61.9 | Pass       |
| `--color-positive` `#81C784`                    | `--color-surface` `#252525`       |     7.62:1 |   -60.5 | Pass       |
| `--color-market-steam` `#36B368`                | `--color-paper` `#1C1C1C`         |     6.33:1 |   -50.2 | Pass       |
| `--color-market-steam` `#36B368`                | `--color-surface` `#252525`       |     5.70:1 |   -48.9 | Pass       |
| `--color-market-gamerpay` `#019EFF`             | `--color-paper` `#1C1C1C`         |     5.95:1 |   -46.2 | Pass       |
| `--color-market-gamerpay` `#019EFF`             | `--color-surface` `#252525`       |     5.35:1 |   -44.9 | Pass       |
| `--color-market-csfloat` `#DCDCDC`              | `--color-paper` `#1C1C1C`         |    12.43:1 |   -83.8 | Pass       |
| `--color-market-csfloat` `#DCDCDC`              | `--color-surface` `#252525`       |    11.18:1 |   -82.5 | Pass       |

### Dataviz validator summary (`--mode dark --surface "#1C1C1C" --pairs all`)

- Chromatic markets `[#36B368, #019EFF]`: **PASS** on all 5 checks (L inside `0.48–0.70`, C ≥ `0.10`, CVD `ΔE 23.1`, normal `ΔE 24.5`, contrast ≥ `3:1`).
- Three markets `[#36B368, #019EFF, #DCDCDC]`: **PASS** on CVD (`ΔE 19.7`), normal-vision (`ΔE 24.5`), and contrast (`>= 5.95:1`); expected achromatic flags on `#DCDCDC` (`L = 0.894`, `C = 0`).
- Three markets + accent `[#36B368, #019EFF, #DCDCDC, #B8D600]`: Steam vs accent clears both CVD (`ΔE 14.4`) and normal-vision (`ΔE 17.9`), fixing the `12.7` failure of raw `#59BF40`.
- Three markets + invested `[#36B368, #019EFF, #DCDCDC, #9A9A9A]`: normal-vision `ΔE 15.5` passes; deutan `ΔE 6.2` sits in the `6–8` floor band and is paired with dashed stroke + direct `≈` label.

## Consequences

- Every text/background pair passes WCAG 2.1 AA at all sizes, including 11–12 px table headers and corner metadata.
- Market series stay recognizable to existing Desktop/Android users while avoiding Steam-vs-accent confusion.
- Color is never the sole carrier of meaning: deltas pair sign + directional arrow + accessible text, markets pair swatch + name, and invested series pair dashed stroke + `≈`.
