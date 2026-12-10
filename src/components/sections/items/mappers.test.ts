import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ItemHistoryDto, ItemsDto } from "../../../lib/api/types.ts";
import { ItemDetailSection } from "./ItemDetailSection.tsx";
import { ItemsSection } from "./ItemsSection.tsx";
import {
    buildItemPriceAnnotations,
    buildItemPriceReferenceLines,
    buildItemPriceSeries,
    buildItemValueReferenceLines,
    buildItemValueSeries,
    computeHistoryMarketStats,
    computeRowsPerPage,
    extractItemHoldingContext,
    filterHoldingsByQuery,
    getHoldingSortValue,
    ITEMS_PAGE_SIZE,
    pageContaining,
    parseItemsTableParams,
    resolveTableMarket,
    sortHistoryDescending,
    sortHoldings,
    summarizeHoldingsTotals,
} from "./mappers.ts";

const itemsFixture = JSON.parse(
    readFileSync(resolve(process.cwd(), "tests/fixtures/api/items.json"), "utf8"),
) as ItemsDto;

const itemHistoryFixture = JSON.parse(
    readFileSync(resolve(process.cwd(), "tests/fixtures/api/item-history.json"), "utf8"),
) as ItemHistoryDto;

describe("items mappers", () => {
    it("resolves the table market from the filter", () => {
        expect(resolveTableMarket("all", "buff")).toBe("buff");
        expect(resolveTableMarket("steam", "buff")).toBe("steam");
    });

    it("parses query string state for search, sort, direction and tableMarket", () => {
        const defaults = parseItemsTableParams(new URLSearchParams(), "all");
        expect(defaults).toEqual({ q: "", sort: "value", dir: "desc", tableMarket: "steam" });

        const custom = parseItemsTableParams(
            new URLSearchParams("q=%20Redline%20&sort=profitLoss&dir=asc&tableMarket=buff"),
            "all",
        );
        expect(custom).toEqual({ q: "Redline", sort: "profitLoss", dir: "asc", tableMarket: "buff" });

        const invalidTableMarket = parseItemsTableParams(new URLSearchParams("tableMarket=unknown"), "all");
        expect(invalidTableMarket.tableMarket).toBe("steam");

        const fallbackInvalid = parseItemsTableParams(new URLSearchParams("sort=unknown&dir=sideways"), "buff");
        expect(fallbackInvalid).toEqual({ q: "", sort: "value", dir: "desc", tableMarket: "buff" });
    });

    it("filters holdings by item name case-insensitively", () => {
        const filtered = filterHoldingsByQuery(itemsFixture.holdings.items, "printstream");
        expect(filtered.map(item => item.itemId)).toEqual([5, 9]);
        expect(filterHoldingsByQuery(itemsFixture.holdings.items, "   ")).toHaveLength(
            itemsFixture.holdings.items.length,
        );
    });

    it.each([
        ["skeleton tiger factory", "★ Skeleton Knife | Tiger Tooth (Factory New)", true],
        ["Tiger skeleton", "★ Skeleton Knife | Tiger Tooth (Factory New)", true],
        ["sketon tiger", "★ Skeleton Knife | Tiger Tooth (Factory New)", false],
        ["stattrak ak redline", "StatTrak™ AK-47 | Redline (Field-Tested)", true],
        ["", "★ Skeleton Knife | Tiger Tooth (Factory New)", true],
        ["   ", "StatTrak™ AK-47 | Redline (Field-Tested)", true],
        ["★ | ( ) - .", "AWP | Asiimov (Well-Worn)", true],
        ["ak47", "AK-47 | Redline (Field-Tested)", true],
        ["ak-47", "AK-47 | Redline (Field-Tested)", true],
        ["m4a1s", "M4A1-S | Hyper Beast (Minimal Wear)", true],
        ["m4a1 s hyper", "M4A1-S | Hyper Beast (Minimal Wear)", true],
        ["ÉLITE", "Elite Build", true],
        ["elite", "ÉLITE Build", true],
        ["ﬁre ① ＡＫ", "Fire Serpent 1 AK", true],
        ["ak\u0000redline\t\n\u0007", "AK-47 | Redline (Field-Tested)", true],
        ["\u0000\u001b\u007f", "AWP | Asiimov (Well-Worn)", true],
        ["ak\uD800redline", "AK-47 | Redline (Field-Tested)", true],
        ["𠀀", "𠀀 Sticker", true],
        ["𠀀", "AK-47 | Redline (Field-Tested)", false],
        ["الله", "ﷺ Charm", true],
        ["ﷺ", "Charm | صلى الله عليه وسلم", true],
        ["ﷺ", "AK-47 | Redline (Field-Tested)", false],
        ["redline ak asiimov", "AK-47 | Redline (Field-Tested)", false],
        ["neon rider", "AK-47 | Redline (Field-Tested)", false],
    ])("matches %j against %j: %s", (query, name, expected) => {
        const holding = { ...itemsFixture.holdings.items[0], name };
        expect(filterHoldingsByQuery([holding], query)).toEqual(expected ? [holding] : []);
    });

    it("keeps the list order when filtering by several words", () => {
        const filtered = filterHoldingsByQuery(itemsFixture.holdings.items, "stattrak ak");
        expect(filtered.map(item => item.name)).toEqual([
            "StatTrak™ AK-47 | Neon Rider (Minimal Wear)",
            "StatTrak™ MAC-10 | Disco Tech (Field-Tested)",
            "★ StatTrak™ Bayonet | Damascus Steel (Field-Tested)",
        ]);
        expect(filterHoldingsByQuery(itemsFixture.holdings.items, "factory").map(item => item.itemId)).toEqual(
            itemsFixture.holdings.items.filter(item => item.name.includes("Factory")).map(item => item.itemId),
        );
    });

    it("deduplicates repeated query words so hostile queries stay bounded", () => {
        const holdings = itemsFixture.holdings.items;
        const includes = vi.spyOn(String.prototype, "includes");
        const filtered = filterHoldingsByQuery(holdings, "redline ".repeat(5000));
        const calls = includes.mock.calls.length;
        includes.mockRestore();

        expect(filtered.map(item => item.itemId)).toEqual([1]);
        expect(calls).toBeLessThanOrEqual(holdings.length);
    });

    it("stops at the first missing word of a query with thousands of distinct words", () => {
        const holdings = itemsFixture.holdings.items;
        const query = Array.from({ length: 5000 }, (_, index) => `x${index}q`).join(" ");
        const includes = vi.spyOn(String.prototype, "includes");
        const filtered = filterHoldingsByQuery(holdings, query);
        const calls = includes.mock.calls.length;
        includes.mockRestore();

        expect(filtered).toEqual([]);
        expect(calls).toBe(holdings.length);
    });

    it("matches words inside a very long item name", () => {
        const holding = {
            ...itemsFixture.holdings.items[0],
            name: `AK-47 | Redline ${"a".repeat(100_000)} (Field-Tested)`,
        };
        expect(filterHoldingsByQuery([holding], "redline ak47 tested")).toEqual([holding]);
        expect(filterHoldingsByQuery([holding], "redline asiimov")).toEqual([]);
    });

    it("never builds a regular expression from the query", () => {
        const regExp = vi.spyOn(globalThis, "RegExp");
        const filtered = filterHoldingsByQuery(itemsFixture.holdings.items, "(.*)[ redline \\");
        const constructed = regExp.mock.calls.length;
        regExp.mockRestore();

        expect(filtered.map(item => item.itemId)).toEqual([1]);
        expect(constructed).toBe(0);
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
        expect(getHoldingSortValue(redline, "steam", "change7d")).toBeCloseTo(-5.254, 3);
        expect(getHoldingSortValue(redline, "steam", "change30d")).toBeCloseTo(-2.41, 2);
        expect(getHoldingSortValue(redline, "buff", "price")).toBe(44.85);

        const missingBuff = itemsFixture.holdings.items.find(item => item.itemId === 23)!;
        expect(getHoldingSortValue(missingBuff, "buff", "price")).toBeNull();

        const noCost = itemsFixture.holdings.items.find(item => item.itemId === 30)!;
        expect(getHoldingSortValue(noCost, "buff", "averagePurchasePrice")).toBeNull();
        expect(getHoldingSortValue(noCost, "buff", "invested")).toBeNull();
    });

    it("summarizes the quantity and cost of the current holdings ignoring null invested", () => {
        const totals = summarizeHoldingsTotals(itemsFixture.holdings.items);
        expect(totals.totalUnits).toBe(233);
        expect(totals.totalInvested).toBeCloseTo(12048.71, 2);
    });

    it("sorts the full inventory in both directions with missing prices last", () => {
        const holdings = itemsFixture.holdings.items;
        const ascending = sortHoldings(holdings, "steam", "price", "asc");
        const descending = sortHoldings(holdings, "steam", "price", "desc");
        const lastIndex = holdings.length - 1;

        expect(ascending[0].markets.steam?.price).toBeGreaterThan(0);
        expect(ascending[0].itemId).toBe(descending[lastIndex - 1].itemId);
        expect(descending[0].itemId).toBe(ascending[lastIndex - 1].itemId);
        expect(ascending[lastIndex].markets.steam?.price).toBeNull();
        expect(descending[lastIndex].markets.steam?.price).toBeNull();
        expect(holdings[0].itemId).toBe(1);
    });

    it("computes item detail market stats, series with null gaps, reference lines and annotations", () => {
        const context = extractItemHoldingContext(itemsFixture, 1);
        expect(context).not.toBeNull();
        expect(context?.averagePurchasePrice).toBe(27.4);
        expect(context?.invested).toBe(219.2);
        expect(context?.breakEven.steam).toBe(31.51);
        expect(context?.breakEven.buff).toBeCloseTo(28.1026, 4);

        const stats = computeHistoryMarketStats(itemHistoryFixture.history, ["steam", "csfloat", "buff"], context);
        const steamStats = stats.find(entry => entry.market === "steam");
        const buffStats = stats.find(entry => entry.market === "buff");

        expect(steamStats?.lastPrice?.value).toBe(51.03);
        expect(steamStats?.maximumPrice?.value).toBe(55.12);
        expect(steamStats?.maximumPrice?.registro.registroId).toBe(73);
        expect(steamStats?.minimumPrice?.value).toBe(21.1);
        expect(steamStats?.minimumPrice?.registro.registroId).toBe(46);
        expect(steamStats?.breakEven).toBe(31.51);

        expect(buffStats?.lastPrice?.registro.registroId).toBe(78);
        expect(buffStats?.lastPrice?.value).toBe(44.85);
        expect(buffStats?.breakEven).toBeCloseTo(28.1026, 4);

        const priceSeries = buildItemPriceSeries(itemHistoryFixture.history, ["steam", "csfloat", "buff"]);
        expect(priceSeries).toHaveLength(3);
        const steamReg20 = priceSeries[0].points.find(pt => pt.x === "2025-07-31T18:37:00+02:00");
        expect(steamReg20?.y).toBeNull();
        const buffReg12 = priceSeries[2].points.find(pt => pt.key === "12");
        expect(buffReg12?.y).toBeNull();
        expect(priceSeries[2].note).toBeUndefined();

        const valueSeries = buildItemValueSeries(
            itemHistoryFixture.history,
            ["steam"],
            itemHistoryFixture.isApproximation,
        );
        expect(valueSeries[0].isApproximation).toBe(false);
        expect(valueSeries[0].points[0].y).toBe(254.48);

        expect(buildItemPriceReferenceLines(context, "all")).toHaveLength(1);
        expect(buildItemPriceReferenceLines(context, "steam")).toHaveLength(2);
        expect(buildItemPriceReferenceLines(context, "buff")).toHaveLength(2);
        expect(buildItemValueReferenceLines(context)).toHaveLength(1);

        const noCostContext = extractItemHoldingContext(itemsFixture, 30);
        expect(noCostContext?.averagePurchasePrice).toBeNull();
        expect(noCostContext?.invested).toBeNull();
        expect(buildItemPriceReferenceLines(noCostContext, "buff")).toEqual([]);
        expect(buildItemValueReferenceLines(noCostContext)).toEqual([]);

        expect(buildItemPriceAnnotations(stats, "all")).toHaveLength(0);
        expect(buildItemPriceAnnotations(stats, "steam")).toHaveLength(2);

        const descending = sortHistoryDescending(itemHistoryFixture.history);
        expect(descending[0].registro.registroId).toBe(78);
        expect(descending[descending.length - 1].registro.registroId).toBe(1);
    });

    it("renders null market prices and null cost as em-dash rather than zero in table cells", () => {
        const missingBuffHolding = itemsFixture.holdings.items.find(item => item.itemId === 23)!;
        const noCostHolding = itemsFixture.holdings.items.find(item => item.itemId === 30)!;
        const subset: ItemsDto = {
            ...itemsFixture,
            holdings: {
                page: 1,
                pageSize: 8,
                totalCount: 2,
                items: [missingBuffHolding, noCostHolding],
            },
        };
        const html = renderToString(
            createElement(ItemsSection, {
                initialData: subset,
                initialMarket: "buff",
                initialRange: "all",
                initialTableState: { q: "", sort: "name", dir: "asc", tableMarket: "buff" },
            }),
        );

        expect(html).toContain("—");
        expect(html).toContain("Sin precio en el último registro del rango");
        expect(html).toContain("Sin precio medio de compra registrado");
        expect(html).not.toContain("0,00 €");
    });

    it("escapes item names in table text and title attributes during SSR", () => {
        const item = { ...itemsFixture.holdings.items[0], name: `<b>"Redline"</b>` };
        const html = renderToString(
            createElement(ItemsSection, {
                initialData: { ...itemsFixture, holdings: { page: 1, pageSize: 1, totalCount: 1, items: [item] } },
                initialMarket: "buff",
                initialRange: "all",
                initialTableState: { q: "", sort: "name", dir: "asc", tableMarket: "buff" },
            }),
        );

        const escapedName = "&lt;b&gt;&quot;Redline&quot;&lt;/b&gt;";
        expect(html).toContain(`title="${escapedName}"`);
        expect(html).toContain(`>${escapedName}</span>`);
        expect(html).not.toContain(item.name);
    });

    it("renders historical values without approximation markers for a removed holding", () => {
        const html = renderToString(
            createElement(ItemDetailSection, {
                initialData: { ...itemHistoryFixture, quantity: 0 },
                holdingContext: null,
                holdingUnavailable: false,
                initialMarket: "steam",
                initialRange: "all",
            }),
        );

        expect(html).toContain("408,24 €");
        expect(html).not.toContain("Steam valor ≈");
        expect(html).not.toContain("Último valor observado ≈");
        expect(html).not.toContain("Valor aproximado");
        expect(html).not.toContain("el valor estimado en las observaciones con precio es 0,00 €");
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

describe("items rows per page", () => {
    const layout = { availableHeight: 500, headerHeight: 52.5, rowHeight: 44.5, paginationHeight: 52, totalCount: 28 };

    it("leaves room for the pagination only when the rows do not fit", () => {
        expect(computeRowsPerPage(layout)).toBe(8);
        expect(computeRowsPerPage({ ...layout, totalCount: 9 })).toBe(9);
        expect(computeRowsPerPage({ ...layout, totalCount: 10 })).toBe(8);
    });

    it("fills the exact height without exceeding it", () => {
        const exact = layout.headerHeight + 6 * 45 + layout.paginationHeight;
        expect(computeRowsPerPage({ ...layout, availableHeight: exact })).toBe(6);
        expect(computeRowsPerPage({ ...layout, availableHeight: exact - 1 })).toBe(5);
        expect(computeRowsPerPage({ ...layout, availableHeight: exact + 44 })).toBe(6);
    });

    it("never goes below one row", () => {
        for (const availableHeight of [0, -200, 40, 104]) {
            expect(computeRowsPerPage({ ...layout, availableHeight })).toBe(1);
        }
    });

    it("supports an empty list and falls back to the default size without a measurable row", () => {
        expect(computeRowsPerPage({ ...layout, totalCount: 0 })).toBe(9);
        for (const rowHeight of [0, -1, Number.NaN]) {
            expect(computeRowsPerPage({ ...layout, rowHeight })).toBe(ITEMS_PAGE_SIZE);
        }
    });

    it("gives the same result when a collapsed border makes the measured row shorter", () => {
        for (let availableHeight = 200; availableHeight <= 1200; availableHeight++) {
            const input = { ...layout, availableHeight };
            expect(computeRowsPerPage({ ...input, rowHeight: 44 })).toBe(computeRowsPerPage(input));
        }
    });

    it("settles after the pagination appears or disappears", () => {
        for (let availableHeight = 0; availableHeight <= 2000; availableHeight++) {
            const measure = (paginated: boolean) =>
                computeRowsPerPage({
                    ...layout,
                    availableHeight,
                    paginationHeight: paginated ? layout.paginationHeight : 0,
                });
            const first = measure(false);
            const second = measure(first < layout.totalCount);
            expect(measure(second < layout.totalCount)).toBe(second);
        }
    });
});

describe("items page containing an index", () => {
    it("keeps the first visible item on the page when the row count changes", () => {
        const firstIndex = 11;
        for (const rowsPerPage of [1, 3, 5, 7, 8, 11, 15, 28, 40]) {
            const page = pageContaining(firstIndex, rowsPerPage, 28);
            expect(firstIndex).toBeGreaterThanOrEqual((page - 1) * rowsPerPage);
            expect(firstIndex).toBeLessThan(page * rowsPerPage);
        }
    });

    it("stays in range", () => {
        expect(pageContaining(27, 15, 28)).toBe(2);
        expect(pageContaining(100, 10, 28)).toBe(3);
        expect(pageContaining(-10, 10, 28)).toBe(1);
        expect(pageContaining(0, 10, 0)).toBe(1);
        expect(pageContaining(20, 10, 0)).toBe(1);
    });
});
