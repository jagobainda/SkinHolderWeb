import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EvolutionDto, StatsSummaryDto } from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy.ts";
import { getOrderedMarkets } from "../../../lib/markets.ts";
import { SummarySection } from "./SummarySection.tsx";
import { buildEvolutionLineSeries, buildEvolutionReferenceLines, resolveHeroMetric } from "./summary-data.ts";

function loadFixture<T>(name: string): T {
    const filePath = resolve(process.cwd(), "tests/fixtures/api", name);
    return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

const summaryFixture = loadFixture<StatsSummaryDto>("summary.json");
const summaryEmptyFixture = loadFixture<StatsSummaryDto>("summary-empty.json");
const evolutionFixture = loadFixture<EvolutionDto>("evolution.json");

describe("summary-data", () => {
    it("selects the API bestMarket for the hero KPI when market=all", () => {
        const hero = resolveHeroMetric(summaryFixture, "all");
        expect(hero.kind).toBe("best");
        expect(hero.primaryMarket).toBe("steam");
        expect(hero.bestMarkets).toEqual(["steam"]);
        expect(hero.value).toBe(23089.53);
        expect(hero.profitLoss?.absolute).toBe(10985.71);
        expect(hero.drawdown?.absolute).toBe(-236.66);
    });

    it("marks tied bestMarkets when multiple markets share the lead", () => {
        const tied: StatsSummaryDto = {
            ...summaryFixture,
            bestMarkets: ["steam", "csfloat"],
        };
        const hero = resolveHeroMetric(tied, "all");
        expect(hero.kind).toBe("tied");
        expect(hero.primaryMarket).toBe("steam");
        expect(hero.bestMarkets).toEqual(["steam", "csfloat"]);
    });

    it("uses the filtered buff market and falls back to missingPrice when value is null", () => {
        const hero = resolveHeroMetric(summaryFixture, "buff");
        expect(hero.kind).toBe("selected");
        expect(hero.primaryMarket).toBe("buff");
        expect(hero.value).toBe(21765.13);
        expect(hero.profitLoss?.absolute).toBe(9665.16);

        const missingBuff: StatsSummaryDto = {
            ...summaryFixture,
            markets: {
                ...summaryFixture.markets,
                buff: { value: null, profitLoss: null, drawdown: null },
            },
        };
        const nullHero = resolveHeroMetric(missingBuff, "buff");
        expect(nullHero.value).toBeNull();
        expect(nullHero.profitLoss).toBeNull();
        expect(nullHero.nullReason).toBe(copy.summary.nullReasons.missingPrice);
    });

    it("handles empty summary with no registros", () => {
        const hero = resolveHeroMetric(summaryEmptyFixture, "all");
        expect(hero.kind).toBe("none");
        expect(hero.primaryMarket).toBeNull();
        expect(hero.value).toBeNull();
        expect(hero.nullReason).toBe(copy.summary.nullReasons.noRegistros);
    });

    it("builds mini line series in steam, csfloat, buff order plus stepped invested series", () => {
        const markets = getOrderedMarkets(summaryFixture.markets);
        const series = buildEvolutionLineSeries(evolutionFixture, markets);
        expect(series).toHaveLength(4);
        expect(series.map(s => s.id)).toEqual(["steam", "csfloat", "buff", "invested"]);

        const buff = series[2];
        expect(buff.note).toBeUndefined();
        expect(buff.points.some(p => p.y !== null)).toBe(true);
        expect(buff.points.some(p => p.y === null)).toBe(true);
        expect(buff.points[buff.points.length - 1].y).toBe(21765.13);

        const invested = series[3];
        expect(invested.dashed).toBe(true);
        expect(invested.curve).toBe("stepAfter");
        expect(invested.isApproximation).toBe(true);
        expect(invested.points[0].y).toBe(12043.61);
        expect(invested.points[invested.points.length - 1].y).toBe(12048.71);
    });

    it("builds stepped invested series with null gaps and respects isApproximation", () => {
        const evolutionWithGap: EvolutionDto = {
            points: [
                {
                    registro: { registroId: 1, date: "2026-01-10T10:00:00+01:00" },
                    values: { steam: 1400 },
                    invested: 1000,
                },
                {
                    registro: { registroId: 2, date: "2026-02-10T10:00:00+01:00" },
                    values: { steam: 1500 },
                    invested: null,
                },
                {
                    registro: { registroId: 3, date: "2026-03-10T10:00:00+01:00" },
                    values: { steam: 1600 },
                    invested: 1250,
                },
            ],
            investedLine: 1250,
            isApproximation: false,
        };

        const series = buildEvolutionLineSeries(evolutionWithGap, ["steam"]);
        expect(series).toHaveLength(2);
        const invested = series[1];
        expect(invested.id).toBe("invested");
        expect(invested.dashed).toBe(true);
        expect(invested.curve).toBe("stepAfter");
        expect(invested.isApproximation).toBe(false);
        expect(invested.points.map(p => p.y)).toEqual([1000, null, 1250]);
        expect(buildEvolutionReferenceLines(evolutionWithGap)).toEqual([]);
    });

    it("omits invested reference line when points carry invested or investedLine is null", () => {
        expect(buildEvolutionReferenceLines(evolutionFixture)).toEqual([]);

        const noHistoricalInvested: EvolutionDto = {
            points: [
                {
                    registro: { registroId: 1, date: "2026-01-10T10:00:00+01:00" },
                    values: { steam: 1400 },
                    invested: null,
                },
            ],
            investedLine: 1000,
            isApproximation: true,
        };
        expect(buildEvolutionLineSeries(noHistoricalInvested, ["steam"]).map(s => s.id)).toEqual(["steam"]);
        const refs = buildEvolutionReferenceLines(noHistoricalInvested);
        expect(refs).toHaveLength(1);
        expect(refs[0].value).toBe(1000);
        expect(refs[0].dashed).toBe(true);
        expect(refs[0].isApproximation).toBe(true);

        const noInvestedAtAll: EvolutionDto = {
            ...noHistoricalInvested,
            investedLine: null,
        };
        expect(buildEvolutionReferenceLines(noInvestedAtAll)).toEqual([]);
    });

    it("renders a dash without approximation mark when summary invested is null", () => {
        const html = renderToString(
            createElement(SummarySection, {
                initialSummary: { ...summaryFixture, invested: null },
                initialEvolution: evolutionFixture,
                initialQuery: { market: "all", range: "all" },
            }),
        );
        expect(html).toContain(copy.items.nullReasons.noPurchaseCost);
        expect(html).toContain(">—<");
    });
});
