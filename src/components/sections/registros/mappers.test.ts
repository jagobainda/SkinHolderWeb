import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AttributionDto, RegistroDetailDto, RegistrosPageDto } from "../../../lib/api/types.ts";
import { computeWaterfallBars } from "../../charts/math.ts";
import { RegistroDetailSection } from "./RegistroDetailSection.tsx";
import {
    buildAttributionWaterfallSteps,
    buildCompareOptions,
    computePagination,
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

    it("builds compareTo options only from earlier registros, newest first, labelled with id and date", () => {
        const current = registrosFixture.items.find(entry => entry.registro.registroId === 77)!.registro;
        const options = buildCompareOptions(registrosFixture.items, current);

        expect(options[0]).toEqual({ value: "76", label: "#76 · 29/11/2026 12:00" });
        expect(options.at(-1)?.value).toBe("29");
        expect(options).toHaveLength(48);
        expect(options.some(option => option.value === "77" || option.value === "78")).toBe(false);
    });

    it("keeps an earlier registro with the same instant and excludes the current one", () => {
        const [first, second] = registrosFixture.items;
        const sameInstant = { ...second, registro: { ...second.registro, date: first.registro.date } };
        const options = buildCompareOptions([first, sameInstant], first.registro);

        expect(options.map(option => option.value)).toEqual([String(second.registro.registroId)]);
    });

    it("builds exact waterfall bridge steps including explicit residual for Steam, CSFloat and Buff", () => {
        const steamSteps = buildAttributionWaterfallSteps(registroDetailFixture, attributionFixture, "steam");
        expect(steamSteps.length).toBeGreaterThanOrEqual(4);
        expect(steamSteps[0].kind).toBe("start");
        expect(steamSteps[0].value).toBeCloseTo(23041.49, 2);
        expect(steamSteps[steamSteps.length - 2].kind).toBe("residual");
        expect(steamSteps[steamSteps.length - 2].value).toBe(-121.4);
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

        const buffSteps = buildAttributionWaterfallSteps(registroDetailFixture, attributionFixture, "buff");
        const buffLayout = computeWaterfallBars(buffSteps);
        expect(buffLayout.bars[buffLayout.bars.length - 2].to).toBeCloseTo(
            buffLayout.bars[buffLayout.bars.length - 1].to,
            2,
        );

        const missingBuffAttribution: AttributionDto = {
            ...attributionFixture,
            markets: {
                ...attributionFixture.markets,
                buff: { totalChange: null, estimatedContributions: 0, residual: null },
            },
        };
        expect(buildAttributionWaterfallSteps(registroDetailFixture, missingBuffAttribution, "buff")).toEqual([]);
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

    it("renders exact snapshot attribution and recorded quantities during SSR", () => {
        const html = renderToString(
            createElement(RegistroDetailSection, {
                initialDetail: registroDetailFixture,
                initialAttribution: attributionFixture,
                compareOptions: [],
                compareCandidatesTotal: 0,
                initialMarket: "steam",
            }),
        );

        expect(html).toContain("Contribuciones por item");
        expect(html).not.toContain("≈");
        expect(html).not.toContain("Cant. actual");
    });

    it.each([
        { totalChange: null, expected: 'aria-hidden="true">—</span>' },
        { totalChange: { absolute: 0, percent: 0 }, expected: ">0,00 €</span>" },
    ])(
        "renders zero contributions according to whether the market has comparable totals ($totalChange)",
        ({ totalChange, expected }) => {
            const html = renderToString(
                createElement(RegistroDetailSection, {
                    initialDetail: registroDetailFixture,
                    initialAttribution: {
                        ...attributionFixture,
                        items: [],
                        markets: { buff: { totalChange, estimatedContributions: 0, residual: null } },
                    },
                    compareOptions: [],
                    compareCandidatesTotal: 0,
                    initialMarket: "buff",
                }),
            );

            const contributions = html.match(/<dt\b[^>]*>Contribuciones calculadas<\/dt><dd\b[^>]*>(.*?)<\/dd>/s)?.[1];
            expect(contributions).toContain(expected);
        },
    );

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
