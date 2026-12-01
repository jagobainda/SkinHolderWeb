import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { ItemHistoryDto, ItemsDto } from "../../../lib/api/types.ts";
import {
    buildItemPriceAnnotations,
    buildItemPriceReferenceLines,
    buildItemPriceSeries,
    buildItemValueReferenceLines,
    buildItemValueSeries,
    buildPositionSummaryRows,
    computeHistoryMarketStats,
    extractItemHoldingContext,
    filterHoldingsByQuery,
    getHoldingSortValue,
    getVisibleMarkets,
    parseItemsTableParams,
    resolveTableMarket,
    sortHistoryDescending,
    summarizeHoldingsTotals,
} from "./mappers.ts";

const itemsFixture = JSON.parse(
    readFileSync(resolve(process.cwd(), "tests/fixtures/api/items.json"), "utf8"),
) as ItemsDto;

const itemHistoryFixture = JSON.parse(
    readFileSync(resolve(process.cwd(), "tests/fixtures/api/item-history.json"), "utf8"),
) as ItemHistoryDto;

describe("items mappers", () => {
    it("resolves visible markets and table market consistently", () => {
        expect(getVisibleMarkets("all")).toEqual(["steam", "gamerpay", "csfloat"]);
        expect(getVisibleMarkets("csfloat")).toEqual(["csfloat"]);
        expect(resolveTableMarket("all", "gamerpay")).toBe("gamerpay");
        expect(resolveTableMarket("steam", "gamerpay")).toBe("steam");
    });

    it("parses query string state for search, sort, direction and tableMarket", () => {
        const defaults = parseItemsTableParams(new URLSearchParams(), "all");
        expect(defaults).toEqual({ q: "", sort: "value", dir: "desc", tableMarket: "steam" });

        const custom = parseItemsTableParams(
            new URLSearchParams("q=%20Redline%20&sort=profitLoss&dir=asc&tableMarket=csfloat"),
            "all",
        );
        expect(custom).toEqual({ q: "Redline", sort: "profitLoss", dir: "asc", tableMarket: "csfloat" });

        const fallbackInvalid = parseItemsTableParams(new URLSearchParams("sort=unknown&dir=sideways"), "gamerpay");
        expect(fallbackInvalid).toEqual({ q: "", sort: "value", dir: "desc", tableMarket: "gamerpay" });
    });

    it("filters holdings by item name case-insensitively", () => {
        const filtered = filterHoldingsByQuery(itemsFixture.holdings.items, "printstream");
        expect(filtered.map(item => item.itemId)).toEqual([5, 9]);
        expect(filterHoldingsByQuery(itemsFixture.holdings.items, "   ")).toHaveLength(
            itemsFixture.holdings.items.length,
        );
    });

    it("extracts sort values across all holding and market fields including nulls", () => {
        const redline = itemsFixture.holdings.items[0];
        expect(getHoldingSortValue(redline, "steam", "name")).toBe("AK-47 | Redline (Field-Tested)");
        expect(getHoldingSortValue(redline, "steam", "quantity")).toBe(8);
        expect(getHoldingSortValue(redline, "steam", "averagePurchasePrice")).toBe(27.4);
        expect(getHoldingSortValue(redline, "steam", "invested")).toBe(219.2);
        expect(getHoldingSortValue(redline, "steam", "price")).toBe(51.03);
        expect(getHoldingSortValue(redline, "steam", "value")).toBe(408.24);
        expect(getHoldingSortValue(redline, "steam", "profitLoss")).toBe(189.04);
        expect(getHoldingSortValue(redline, "steam", "weightPercent")).toBeCloseTo(1.768, 3);
        expect(getHoldingSortValue(redline, "steam", "changePrevious")).toBeCloseTo(5.893, 3);
        expect(getHoldingSortValue(redline, "steam", "change7d")).toBeCloseTo(-5.254, 3);
        expect(getHoldingSortValue(redline, "steam", "change30d")).toBeCloseTo(-2.41, 2);
        expect(getHoldingSortValue(redline, "steam", "maximumPrice")).toBe(55.12);
        expect(getHoldingSortValue(redline, "steam", "minimumPrice")).toBe(21.1);
        expect(getHoldingSortValue(redline, "steam", "breakEven")).toBe(31.51);

        expect(getHoldingSortValue(redline, "gamerpay", "price")).toBeNull();
        expect(getHoldingSortValue(redline, "gamerpay", "breakEven")).toBeNull();
        expect(getHoldingSortValue(redline, "gamerpay", "maximumPrice")).toBe(36.38);
    });

    it("summarizes holdings totals and position groups from the real fixture", () => {
        const totals = summarizeHoldingsTotals(itemsFixture.holdings.items);
        expect(totals.totalPositions).toBe(28);
        expect(totals.totalUnits).toBeGreaterThan(0);
        expect(totals.totalInvested).toBeGreaterThan(0);

        const rows = buildPositionSummaryRows(itemsFixture.positions, ["steam", "gamerpay", "csfloat"]);
        expect(rows).toHaveLength(3);
        expect(rows[0].profit.count).toBe(27);
        expect(rows[0].unpricedCount).toBe(1);
        expect(rows[1].unpricedCount).toBe(28);
    });

    it("computes item detail market stats, series with null gaps, reference lines and annotations", () => {
        const context = extractItemHoldingContext(itemsFixture, 1);
        expect(context).not.toBeNull();
        expect(context?.averagePurchasePrice).toBe(27.4);
        expect(context?.invested).toBe(219.2);
        expect(context?.breakEven.steam).toBe(31.51);
        expect(context?.breakEven.gamerpay).toBeNull();

        const stats = computeHistoryMarketStats(itemHistoryFixture.history, ["steam", "gamerpay", "csfloat"], context);
        const steamStats = stats.find(entry => entry.market === "steam");
        const gamerpayStats = stats.find(entry => entry.market === "gamerpay");

        expect(steamStats?.lastPrice?.value).toBe(51.03);
        expect(steamStats?.maximumPrice?.value).toBe(55.12);
        expect(steamStats?.maximumPrice?.registro.registroId).toBe(73);
        expect(steamStats?.minimumPrice?.value).toBe(21.1);
        expect(steamStats?.minimumPrice?.registro.registroId).toBe(46);
        expect(steamStats?.breakEven).toBe(31.51);

        expect(gamerpayStats?.lastPrice?.registro.registroId).toBe(53);
        expect(gamerpayStats?.breakEven).toBeNull();

        const priceSeries = buildItemPriceSeries(itemHistoryFixture.history, ["steam", "gamerpay", "csfloat"]);
        expect(priceSeries).toHaveLength(3);
        const steamReg20 = priceSeries[0].points.find(pt => pt.x === "2025-07-31T18:37:00+02:00");
        expect(steamReg20?.y).toBeNull();
        const gamerpayLast = priceSeries[1].points[priceSeries[1].points.length - 1];
        expect(gamerpayLast.y).toBeNull();

        const valueSeries = buildItemValueSeries(itemHistoryFixture.history, ["steam"]);
        expect(valueSeries[0].isApproximation).toBe(true);
        expect(valueSeries[0].points[0].y).toBe(254.48);

        expect(buildItemPriceReferenceLines(context, "all")).toHaveLength(1);
        expect(buildItemPriceReferenceLines(context, "steam")).toHaveLength(2);
        expect(buildItemPriceReferenceLines(context, "gamerpay")).toHaveLength(1);
        expect(buildItemValueReferenceLines(context)).toHaveLength(1);

        expect(buildItemPriceAnnotations(stats, "all")).toHaveLength(0);
        expect(buildItemPriceAnnotations(stats, "steam")).toHaveLength(2);

        const descending = sortHistoryDescending(itemHistoryFixture.history);
        expect(descending[0].registro.registroId).toBe(78);
        expect(descending[descending.length - 1].registro.registroId).toBe(1);
    });

    it("preserves first observation on max and min ties", () => {
        const tiedHistory: ItemHistoryDto["history"] = [
            {
                registro: { registroId: 10, date: "2026-01-01T10:00:00+01:00" },
                markets: { steam: { price: 15, value: 30 } },
            },
            {
                registro: { registroId: 11, date: "2026-01-02T10:00:00+01:00" },
                markets: { steam: { price: 15, value: 30 } },
            },
        ];
        const stats = computeHistoryMarketStats(tiedHistory, ["steam"], null);
        expect(stats[0].maximumPrice?.registro.registroId).toBe(10);
        expect(stats[0].minimumPrice?.registro.registroId).toBe(10);
        expect(buildItemPriceAnnotations(stats, "steam")).toHaveLength(1);
    });
});
