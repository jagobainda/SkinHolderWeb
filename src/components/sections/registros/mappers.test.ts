import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { AttributionDto, RegistroDetailDto, RegistrosPageDto } from "../../../lib/api/types.ts";
import { computeWaterfallBars } from "../../charts/math.ts";
import {
    buildAttributionWaterfallSteps,
    buildCompareOptions,
    computePagination,
    pageSizeOptions,
    rankItemsByLargestValue,
    summarizeAttributionStatuses,
} from "./mappers.ts";

const registrosFixture = JSON.parse(
    readFileSync(resolve(process.cwd(), "tests/fixtures/api/registros.json"), "utf8"),
) as RegistrosPageDto;

const registroDetailFixture = JSON.parse(
    readFileSync(resolve(process.cwd(), "tests/fixtures/api/registro-detail.json"), "utf8"),
) as RegistroDetailDto;

const attributionFixture = JSON.parse(
    readFileSync(resolve(process.cwd(), "tests/fixtures/api/attribution.json"), "utf8"),
) as AttributionDto;

describe("registros mappers", () => {
    it("keeps a valid page size from the URL among the options", () => {
        expect(pageSizeOptions(50)).toEqual([25, 50, 100]);
        expect(pageSizeOptions(80)).toEqual([25, 50, 80, 100]);
        expect(pageSizeOptions(1)).toEqual([1, 25, 50, 100]);
    });

    it("computes pagination ranges and ellipsis cleanly", () => {
        const page1 = computePagination(1, 50, registrosFixture.totalCount);
        expect(page1.totalPages).toBe(2);
        expect(page1.startIndex).toBe(1);
        expect(page1.endIndex).toBe(50);
        expect(page1.hasPrevious).toBe(false);
        expect(page1.hasNext).toBe(true);
        expect(page1.visiblePages).toEqual([1, 2]);

        const page2 = computePagination(2, 50, registrosFixture.totalCount);
        expect(page2.startIndex).toBe(51);
        expect(page2.endIndex).toBe(78);
        expect(page2.hasPrevious).toBe(true);
        expect(page2.hasNext).toBe(false);

        const middleMany = computePagination(5, 25, 250);
        expect(middleMany.totalPages).toBe(10);
        expect(middleMany.visiblePages).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10]);

        const empty = computePagination(1, 50, 0);
        expect(empty.startIndex).toBe(0);
        expect(empty.endIndex).toBe(0);
        expect(empty.totalPages).toBe(1);
    });

    it("builds compareTo options excluding current registro and including external baseline", () => {
        const options = buildCompareOptions(registrosFixture.items, 78, attributionFixture.baseline, false);
        expect(options[0].value).toBe("");
        expect(options[0].label).toContain("#77");
        expect(options.some(opt => opt.value === "78")).toBe(false);
        expect(options.some(opt => opt.value === "77")).toBe(true);

        const withOldBaseline = buildCompareOptions(
            registrosFixture.items,
            78,
            { registroId: 1, date: "2025-01-10T11:00:00+01:00" },
            true,
        );
        expect(withOldBaseline.some(opt => opt.value === "1")).toBe(true);
    });

    it("builds exact waterfall bridge steps including explicit residual for Steam and CSFloat", () => {
        const steamSteps = buildAttributionWaterfallSteps(registroDetailFixture, attributionFixture, "steam");
        expect(steamSteps.length).toBeGreaterThanOrEqual(4);
        expect(steamSteps[0].kind).toBe("start");
        expect(steamSteps[0].value).toBeCloseTo(23324.79, 2);
        expect(steamSteps[steamSteps.length - 2].kind).toBe("residual");
        expect(steamSteps[steamSteps.length - 2].value).toBe(-404.7);
        expect(steamSteps[steamSteps.length - 1].kind).toBe("total");
        expect(steamSteps[steamSteps.length - 1].value).toBe(23089.53);

        const steamLayout = computeWaterfallBars(steamSteps);
        const residualBar = steamLayout.bars[steamLayout.bars.length - 2];
        const totalBar = steamLayout.bars[steamLayout.bars.length - 1];
        expect(residualBar.to).toBeCloseTo(totalBar.to, 2);

        const csfloatSteps = buildAttributionWaterfallSteps(registroDetailFixture, attributionFixture, "csfloat");
        const csfloatLayout = computeWaterfallBars(csfloatSteps);
        expect(csfloatLayout.bars[csfloatLayout.bars.length - 2].to).toBeCloseTo(
            csfloatLayout.bars[csfloatLayout.bars.length - 1].to,
            2,
        );

        const gamerpaySteps = buildAttributionWaterfallSteps(registroDetailFixture, attributionFixture, "gamerpay");
        expect(gamerpaySteps).toEqual([]);
    });

    it("returns empty waterfall steps when baseline is null", () => {
        const firstRegistroAttribution: AttributionDto = {
            ...attributionFixture,
            baseline: null,
            items: [],
            markets: {
                steam: { totalChange: null, estimatedContributions: 0, residual: null },
            },
        };
        expect(buildAttributionWaterfallSteps(registroDetailFixture, firstRegistroAttribution, "steam")).toEqual([]);
    });

    it("summarizes attribution item statuses from real fixture", () => {
        const counts = summarizeAttributionStatuses(attributionFixture.items);
        expect(counts.new).toBe(1);
        expect(counts.disappeared).toBe(1);
        expect(counts.retained).toBe(27);
    });

    it("ranks items by their largest absolute value across the visible markets", () => {
        const ranked = rankItemsByLargestValue(attributionFixture.items, ["steam", "csfloat"]);
        const scores = ranked.map(item =>
            Math.max(0, Math.abs(item.markets.steam?.value ?? 0), Math.abs(item.markets.csfloat?.value ?? 0)),
        );
        expect(ranked).toHaveLength(attributionFixture.items.length);
        expect(scores).toEqual([...scores].sort((left, right) => right - left));

        const missing = Array.from({ length: 10 }, (_, itemId) => ({ itemId, markets: { steam: { value: null } } }));
        const zero = { itemId: 99, markets: { steam: { value: 0 } } };
        expect(rankItemsByLargestValue([...missing, zero], ["steam"])[0]).toBe(zero);

        const detailRanked = rankItemsByLargestValue(registroDetailFixture.items, ["steam"]);
        expect(detailRanked[0].markets.steam?.value).toBe(
            Math.max(...registroDetailFixture.items.map(item => item.markets.steam?.value ?? 0)),
        );
    });
});
