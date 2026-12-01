import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { EvolutionDto, StatsSummaryDto } from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy/index.ts";
import {
    buildMarketSparklines,
    buildSummaryChangeRows,
    buildSummaryLineSeries,
    buildSummaryMarketRows,
    buildSummaryReferenceLines,
    getOrderedMarkets,
    resolveHeroMetric,
} from "./summary-data.ts";

function loadFixture<T>(name: string): T {
    const filePath = resolve(process.cwd(), "tests/fixtures/api", name);
    return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

const summaryFixture = loadFixture<StatsSummaryDto>("summary.json");
const summaryEmptyFixture = loadFixture<StatsSummaryDto>("summary-empty.json");
const evolutionFixture = loadFixture<EvolutionDto>("evolution.json");

describe("summary-data", () => {
    it("orders markets consistently as steam, gamerpay, csfloat", () => {
        expect(getOrderedMarkets(summaryFixture.markets)).toEqual(["steam", "gamerpay", "csfloat"]);
        expect(getOrderedMarkets({ csfloat: summaryFixture.markets.csfloat })).toEqual(["csfloat"]);
    });

    it("selects the API bestMarket for the hero KPI when market=all", () => {
        const hero = resolveHeroMetric(summaryFixture, "all");
        expect(hero.kind).toBe("best");
        expect(hero.primaryMarket).toBe("steam");
        expect(hero.bestMarkets).toEqual(["steam"]);
        expect(hero.value).toBe(23089.53);
        expect(hero.profitLoss?.absolute).toBe(11013.1);
        expect(hero.drawdown?.absolute).toBe(-530.52);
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

    it("uses the filtered market and explains GamerPay closure when value is null", () => {
        const hero = resolveHeroMetric(summaryFixture, "gamerpay");
        expect(hero.kind).toBe("selected");
        expect(hero.primaryMarket).toBe("gamerpay");
        expect(hero.value).toBeNull();
        expect(hero.profitLoss).toBeNull();
        expect(hero.nullReason).toBe(copy.summary.nullReasons.gamerpayClosed);
    });

    it("handles empty summary with no registros", () => {
        const hero = resolveHeroMetric(summaryEmptyFixture, "all");
        expect(hero.kind).toBe("none");
        expect(hero.primaryMarket).toBeNull();
        expect(hero.value).toBeNull();
        expect(hero.nullReason).toBe(copy.summary.nullReasons.noRegistros);
    });

    it("builds mini line series preserving null gaps and GamerPay historical note", () => {
        const markets = getOrderedMarkets(summaryFixture.markets);
        const series = buildSummaryLineSeries(evolutionFixture, markets);
        expect(series).toHaveLength(3);
        expect(series.map(s => s.id)).toEqual(["steam", "gamerpay", "csfloat"]);

        const gamerpay = series[1];
        expect(gamerpay.note).toBe(copy.common.markets.gamerpayHistorical);
        expect(gamerpay.points.some(p => p.y !== null)).toBe(true);
        expect(gamerpay.points.some(p => p.y === null)).toBe(true);
        expect(gamerpay.points[gamerpay.points.length - 1].y).toBeNull();
    });

    it("builds invested reference line marked as approximation", () => {
        const refs = buildSummaryReferenceLines(evolutionFixture);
        expect(refs).toHaveLength(1);
        expect(refs[0].value).toBe(evolutionFixture.investedLine);
        expect(refs[0].dashed).toBe(true);
        expect(refs[0].isApproximation).toBe(true);
        expect(buildSummaryReferenceLines(null)).toEqual([]);
    });

    it("builds per-market rows with sparklines, best badge and null reasons", () => {
        const rows = buildSummaryMarketRows(summaryFixture, evolutionFixture);
        expect(rows).toHaveLength(3);

        const steam = rows[0];
        expect(steam.isBest).toBe(true);
        expect(steam.sparkline).toHaveLength(evolutionFixture.points.length);
        expect(steam.maximum?.registro.registroId).toBe(74);
        expect(steam.minimum?.registro.registroId).toBe(46);

        const gamerpay = rows[1];
        expect(gamerpay.isBest).toBe(false);
        expect(gamerpay.value).toBeNull();
        expect(gamerpay.valueNullReason).toBe(copy.summary.nullReasons.gamerpayClosed);
        expect(gamerpay.maximum?.value).toBe(16132.75);

        const sparklines = buildMarketSparklines(evolutionFixture, ["steam"]);
        expect(sparklines.steam).toHaveLength(evolutionFixture.points.length);
    });

    it("maps all six change periods with baselines and per-market null reasons", () => {
        const markets = getOrderedMarkets(summaryFixture.markets);
        const rows = buildSummaryChangeRows(summaryFixture, markets);
        expect(rows.map(r => r.period)).toEqual(["previous", "7d", "30d", "90d", "1y", "total"]);

        const prev = rows[0];
        expect(prev.baseline?.registroId).toBe(77);
        expect(prev.markets.steam?.change?.absolute).toBe(-235.26);
        expect(prev.markets.gamerpay?.change).toBeNull();
        expect(prev.markets.gamerpay?.nullReason).toBe(copy.summary.nullReasons.gamerpayClosed);

        const emptyRows = buildSummaryChangeRows(summaryEmptyFixture, markets);
        expect(emptyRows.every(r => r.baseline === null)).toBe(true);
        expect(emptyRows[0].baselineNullReason).toBe(copy.summary.nullReasons.noRegistros);
    });
});
