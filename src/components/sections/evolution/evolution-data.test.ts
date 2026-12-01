import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { EvolutionDto } from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy.ts";
import {
    buildDrawdownChartData,
    buildDrawdownSummaryRows,
    buildEvolutionLineSeries,
    buildEvolutionPointRows,
    buildEvolutionReferenceLines,
    buildPerformanceSummaryRows,
    buildPeriodDetailRows,
    buildPeriodHeatmapModel,
    formatPeriodLabel,
    getEvolutionMarkets,
    getIsoWeekInfo,
    resolveDetailMarket,
} from "./evolution-data.ts";

function loadFixture<T>(name: string): T {
    const filePath = resolve(process.cwd(), "tests/fixtures/api", name);
    return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

const evolutionFixture = loadFixture<EvolutionDto>("evolution.json");

describe("evolution-data", () => {
    it("extracts ordered markets and resolves initial detail market", () => {
        const markets = getEvolutionMarkets(evolutionFixture);
        expect(markets).toEqual(["steam", "gamerpay", "csfloat"]);
        expect(resolveDetailMarket(markets, evolutionFixture.performance)).toBe("steam");
        expect(resolveDetailMarket(markets, evolutionFixture.performance, "csfloat")).toBe("csfloat");
        expect(resolveDetailMarket(["csfloat"], evolutionFixture.performance, "steam")).toBe("csfloat");
    });

    it("builds line series and invested approximation reference line", () => {
        const markets = getEvolutionMarkets(evolutionFixture);
        const series = buildEvolutionLineSeries(evolutionFixture, markets);
        expect(series).toHaveLength(3);
        expect(series[0].points).toHaveLength(evolutionFixture.points.length);

        const refs = buildEvolutionReferenceLines(evolutionFixture);
        expect(refs).toHaveLength(1);
        expect(refs[0].value).toBe(12076.43);
        expect(refs[0].isApproximation).toBe(true);
    });

    it("maps drawdown series and worst episode including recovered and unrecovered cases", () => {
        const steamDd = buildDrawdownChartData(evolutionFixture.performance.steam);
        expect(steamDd.points.length).toBeGreaterThan(0);
        expect(steamDd.worstEpisode).not.toBeNull();
        expect(steamDd.worstEpisode?.recoveryDate).toBe("2026-09-23T20:06:00+02:00");
        expect(steamDd.worstEpisode?.maxDropPercent).toBeLessThan(-50);

        const gamerpayDd = buildDrawdownChartData(evolutionFixture.performance.gamerpay);
        expect(gamerpayDd.worstEpisode).not.toBeNull();
        expect(gamerpayDd.worstEpisode?.recoveryDate).toBeNull();

        const summaryRows = buildDrawdownSummaryRows(evolutionFixture, ["steam", "gamerpay", "csfloat"]);
        expect(summaryRows).toHaveLength(3);
        expect(summaryRows[0].maximumDrawdown?.peak.registroId).toBe(34);
        expect(summaryRows[0].maximumDrawdown?.valley.registroId).toBe(46);
        expect(summaryRows[1].maximumDrawdown?.recovery).toBeNull();
    });

    it("reports the current drawdown only for the last registro of the series", () => {
        const [steam, gamerpay] = buildDrawdownSummaryRows(evolutionFixture, ["steam", "gamerpay"]);
        expect(steam.current?.registro.registroId).toBe(78);
        expect(gamerpay.current).toBeNull();
        expect(gamerpay.currentNullReason).toBe(copy.evolution.drawdown.noValueInLastRegistro);
        expect(buildDrawdownChartData(evolutionFixture.performance.gamerpay).points.at(-1)?.date).toBe(
            "2026-05-15T15:00:00+02:00",
        );
    });

    it("omits drawdown points and episodes without a percentage", () => {
        const steam = evolutionFixture.performance.steam!;
        const [first, ...rest] = steam.drawdown;
        const performance = {
            ...steam,
            drawdown: [{ ...first, change: { ...first.change, percent: null } }, ...rest],
            maximumDrawdown: steam.maximumDrawdown && {
                ...steam.maximumDrawdown,
                change: { ...steam.maximumDrawdown.change, percent: null },
            },
        };
        const chart = buildDrawdownChartData(performance);
        expect(chart.points).toHaveLength(rest.length);
        expect(chart.worstEpisode).toBeNull();
    });

    it("computes ISO week numbers accurately", () => {
        expect(getIsoWeekInfo("2025-01-06T00:00:00+01:00")).toEqual({ isoYear: 2025, isoWeek: 2, weekday: 1 });
        expect(getIsoWeekInfo("2026-11-30T00:00:00+01:00")).toEqual({ isoYear: 2026, isoWeek: 49, weekday: 1 });
    });

    it("builds monthly PeriodHeatmap preserving null cells for missing consecutive bases", () => {
        const steamMonths = evolutionFixture.performance.steam!.byPeriod.month.periods;
        const model = buildPeriodHeatmapModel(steamMonths, "month");
        expect(model.columns).toHaveLength(12);
        expect(model.rows).toEqual(["2025", "2026"]);
        expect(model.truncated).toBe(false);

        const march2026 = model.cells.find(cell => cell.id === "2026-03");
        expect(march2026).toBeDefined();
        expect(march2026?.value).toBeNull();
        expect(march2026?.secondaryValue).toBeNull();

        const sep2026 = model.cells.find(cell => cell.id === "2026-09");
        expect(sep2026?.value).toBeCloseTo(18.12, 1);
        expect(sep2026?.secondaryValue).toBe(3285.82);
    });

    it("builds weekly and daily PeriodHeatmap models with bounded column counts", () => {
        const steamWeeks = evolutionFixture.performance.steam!.byPeriod.week.periods;
        const weekModel = buildPeriodHeatmapModel(steamWeeks, "week");
        expect(weekModel.columns.length).toBeGreaterThanOrEqual(13);
        expect(weekModel.columns.length).toBeLessThanOrEqual(14);
        expect(weekModel.rows.length).toBeGreaterThan(0);

        const steamDays = evolutionFixture.performance.steam!.byPeriod.day.periods;
        const dayModel = buildPeriodHeatmapModel(steamDays, "day");
        expect(dayModel.columns).toHaveLength(7);
        expect(dayModel.rows.length).toBeLessThanOrEqual(16);
        expect(dayModel.truncated).toBe(dayModel.totalRows > 16);
    });

    it("builds per-market performance summary rows including signed streaks", () => {
        const rows = buildPerformanceSummaryRows(evolutionFixture, ["steam", "gamerpay", "csfloat"], "month");
        expect(rows).toHaveLength(3);

        const steam = rows[0];
        expect(steam.best?.close.registroId).toBe(63);
        expect(steam.worst?.close.registroId).toBe(42);
        expect(steam.volatility).toBeCloseTo(9.28, 1);
        expect(steam.positivePercent).toBe(85);
        expect(steam.streaks).toEqual({ longestPositive: 9, longestNegative: 3, current: 8 });

        const csfloat = rows[2];
        expect(csfloat.streaks.current).toBe(-1);
    });

    it("formats period labels and reverses detail/point rows most recent first", () => {
        expect(formatPeriodLabel("2026-09-01T00:00:00+02:00", "month")).toBe("Sep 2026");
        expect(formatPeriodLabel("2026-11-30T00:00:00+01:00", "day")).toBe("30/11/2026");

        const pointRows = buildEvolutionPointRows(evolutionFixture);
        expect(pointRows[0].registroId).toBe(78);
        expect(pointRows[pointRows.length - 1].registroId).toBe(1);

        const monthDetails = buildPeriodDetailRows(evolutionFixture.performance.steam!.byPeriod.month.periods, "month");
        expect(monthDetails[0].periodLabel).toBe("Nov 2026");
        expect(monthDetails[0].closeRegistroId).toBe(78);
    });

    it("handles completely empty evolution payload safely", () => {
        const emptyEvolution: EvolutionDto = {
            points: [],
            investedLine: 0,
            isApproximation: true,
            performance: {},
        };
        expect(getEvolutionMarkets(emptyEvolution)).toEqual([]);
        expect(buildEvolutionLineSeries(emptyEvolution, [])).toEqual([]);
        expect(buildEvolutionReferenceLines(emptyEvolution)).toEqual([]);
        expect(buildDrawdownChartData(undefined)).toEqual({ points: [], worstEpisode: null });
        expect(buildPeriodHeatmapModel([], "month")).toEqual({
            cells: [],
            columns: [],
            rows: [],
            truncated: false,
            totalRows: 0,
        });
    });
});
