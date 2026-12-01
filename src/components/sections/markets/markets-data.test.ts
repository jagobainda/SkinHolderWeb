import { describe, expect, it } from "vitest";
import fixture from "../../../../tests/fixtures/api/markets.json";
import type { LiquidationDto, MarketsDto } from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy/index.ts";
import {
    buildHistoryRows,
    buildLiquidationRows,
    buildPairSeries,
    buildSpreadBars,
    describeSaleFee,
    getPairs,
    grossNullReason,
    netNullReason,
} from "./markets-data.ts";
import { getOrderedMarkets, missingPriceReason, resolveDetailMarket } from "./shared.ts";

const markets = fixture as unknown as MarketsDto;

describe("shared market helpers", () => {
    it("orders markets as steam, gamerpay, csfloat and only keeps present keys", () => {
        expect(getOrderedMarkets({ csfloat: 1, steam: 2 })).toEqual(["steam", "csfloat"]);
        expect(getOrderedMarkets(markets.liquidation)).toEqual(["steam", "gamerpay", "csfloat"]);
    });

    it("keeps the preferred detail market only when it is available", () => {
        expect(resolveDetailMarket(["steam", "csfloat"], "csfloat")).toBe("csfloat");
        expect(resolveDetailMarket(["steam", "csfloat"], "gamerpay")).toBe("steam");
        expect(resolveDetailMarket([], null)).toBeNull();
    });

    it("explains GamerPay gaps as a closed market", () => {
        expect(missingPriceReason("gamerpay")).toBe(copy.markets.nullReasons.gamerpayClosed);
        expect(missingPriceReason("steam")).toBe(copy.markets.nullReasons.missingPrice);
    });
});

describe("markets history", () => {
    it("extracts the market pairs in API order", () => {
        expect(getPairs(markets.history).map(pair => pair.key)).toEqual([
            "steam-gamerpay",
            "steam-csfloat",
            "gamerpay-csfloat",
        ]);
    });

    it("builds one series per pair for a single metric and keeps nulls as gaps", () => {
        const spread = buildPairSeries(markets.history, "spread");
        expect(spread.map(series => series.label)).toEqual([
            "Steam − GamerPay",
            "Steam − CSFloat",
            "GamerPay − CSFloat",
        ]);
        expect(spread[0].points).toHaveLength(markets.history.length);
        expect(spread[0].points[0]).toEqual({ x: "2025-01-10T11:00:00+01:00", y: 3147.88 });
        expect(spread[0].points.at(-1)?.y).toBeNull();
        expect(spread[1].points.at(-1)?.y).toBe(2529.71);

        const ratio = buildPairSeries(markets.history, "ratio");
        expect(ratio[1].label).toBe("Steam / CSFloat");
        expect(ratio[1].points.at(-1)?.y).toBeCloseTo(1.123041446860916);
        expect(new Set(ratio.map(series => series.colorToken)).size).toBe(3);
    });

    it("lists history rows from the most recent registro with every pair", () => {
        const rows = buildHistoryRows(markets.history);
        expect(rows).toHaveLength(markets.history.length);
        expect(rows[0].registro.registroId).toBe(78);
        expect(rows[0].pairs["steam-gamerpay"]).toEqual({ spread: null, ratio: null });
        expect(rows.at(-1)?.pairs["steam-csfloat"].spread).toBe(988.99);
    });

    it("returns no series or rows for an empty history", () => {
        expect(buildPairSeries([], "spread")).toEqual([]);
        expect(buildHistoryRows([])).toEqual([]);
    });
});

describe("top spreads", () => {
    it("maps every top spread to a bar keyed by item", () => {
        const bars = buildSpreadBars(markets.topSpreads);
        expect(bars).toHaveLength(10);
        expect(bars[0]).toEqual({ id: "14", label: "★ Karambit | Doppler (Factory New)", value: 159.55 });
    });
});

describe("liquidation", () => {
    const rows = buildLiquidationRows(markets.liquidation);

    it("derives the fee amount and the unit coverage per market", () => {
        expect(rows.map(row => row.market)).toEqual(["steam", "gamerpay", "csfloat"]);
        const [steam, gamerpay, csfloat] = rows;
        expect(steam.feeAmount).toBeCloseTo(23089.53 - 20077.82371541502);
        expect(steam.coveragePercent).toBeCloseTo((224 / 233) * 100);
        expect(csfloat.feeAmount).toBeCloseTo(20559.82 - 20148.6236);
        expect(gamerpay.feeAmount).toBeNull();
        expect(gamerpay.coveragePercent).toBe(0);
    });

    it("explains why GamerPay has no gross, fee or net value", () => {
        const gamerpay = rows[1];
        expect(netNullReason(gamerpay)).toBe("Mercado cerrado: sin comisión ni neto estimado");
        expect(grossNullReason(gamerpay)).toBe(copy.markets.nullReasons.gamerpayClosed);
    });

    it("explains markets without prices or without holdings", () => {
        const noPrices: LiquidationDto = {
            grossPricedValue: null,
            netValue: null,
            saleFee: markets.liquidation.csfloat?.saleFee ?? null,
            pricedUnits: 0,
            holdingUnits: 5,
            unavailableReason: "noPrices",
        };
        const [csfloat] = buildLiquidationRows({ csfloat: noPrices });
        expect(netNullReason(csfloat)).toBe(copy.markets.liquidation.reasons.noPrices);
        expect(grossNullReason(csfloat)).toBe(copy.markets.liquidation.reasons.noGross);

        const [empty] = buildLiquidationRows({ steam: { ...noPrices, holdingUnits: 0 } });
        expect(empty.coveragePercent).toBeNull();
        expect(grossNullReason(empty)).toBe(copy.markets.liquidation.reasons.noHoldings);
    });

    it("describes each sale fee with its basis", () => {
        expect(describeSaleFee(markets.liquidation.steam!.saleFee!)).toBe(
            "5,00 % del mercado + 10,00 % del juego sobre el neto que recibe el vendedor · mínimo 0,01 € por unidad",
        );
        expect(describeSaleFee(markets.liquidation.csfloat!.saleFee!)).toBe("2,00 % del mercado sobre el precio bruto");
    });
});
