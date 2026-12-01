import { describe, expect, it } from "vitest";
import {
    buildCalendarWeeks,
    computeDivergingLevel,
    computeDivergingMaxAbs,
    computeNumericDomain,
    computeParetoSeries,
    computeSequentialLevel,
    computeWaterfallBars,
    fitTickLabelChars,
    getMondayWeekdayIndex,
    selectTickIndices,
    toMadridDateKey,
    truncateLabel,
} from "./math";

describe("computeNumericDomain", () => {
    it("ignores null, undefined, and non-finite values", () => {
        const [min, max] = computeNumericDomain([null, 100, undefined, Number.NaN, 200, null], { paddingRatio: 0 });
        expect(min).toBe(100);
        expect(max).toBe(200);
    });

    it("expands constant domains safely", () => {
        const [min, max] = computeNumericDomain([50, 50, null]);
        expect(min).toBeLessThan(50);
        expect(max).toBeGreaterThan(50);
    });

    it("includes zero when requested", () => {
        const [min, max] = computeNumericDomain([120, 240], { includeZero: true, paddingRatio: 0 });
        expect(min).toBe(0);
        expect(max).toBe(240);
    });

    it("returns [0, 1] when no finite values exist", () => {
        expect(computeNumericDomain([null, undefined])).toEqual([0, 1]);
    });
});

describe("computeWaterfallBars", () => {
    it("computes floating bars across start, deltas, residual, and total", () => {
        const result = computeWaterfallBars([
            { id: "start", label: "Inicio", value: 1000, kind: "start" },
            { id: "a", label: "Karambit", value: 250, kind: "delta" },
            { id: "b", label: "AK-47", value: -100, kind: "delta" },
            { id: "res", label: "Residuo", value: -50, kind: "residual", isApproximation: true },
            { id: "end", label: "Fin", value: 1100, kind: "total" },
        ]);

        expect(result.bars).toHaveLength(5);
        expect(result.bars[0]).toMatchObject({ from: 0, to: 1000, min: 0, max: 1000 });
        expect(result.bars[1]).toMatchObject({ from: 1000, to: 1250, min: 1000, max: 1250 });
        expect(result.bars[2]).toMatchObject({ from: 1250, to: 1150, min: 1150, max: 1250 });
        expect(result.bars[3]).toMatchObject({
            from: 1150,
            to: 1100,
            min: 1100,
            max: 1150,
            isApproximation: true,
        });
        expect(result.bars[4]).toMatchObject({ from: 0, to: 1100, min: 0, max: 1100 });
    });

    it("activates focused axis when bridge span is small relative to start total", () => {
        const result = computeWaterfallBars([
            { id: "start", label: "Inicio", value: 23324.79, kind: "start" },
            { id: "a", label: "Karambit", value: 355.2, kind: "delta" },
            { id: "res", label: "Residuo", value: -590.46, kind: "residual" },
            { id: "end", label: "Fin", value: 23089.53, kind: "total" },
        ]);

        expect(result.usesFocusedAxis).toBe(true);
        expect(result.domain[0]).toBeGreaterThan(20000);
        expect(result.domain[1]).toBeGreaterThan(23679.99);
    });

    it("keeps zero baseline when starting from zero delta bridge", () => {
        const result = computeWaterfallBars([
            { id: "a", label: "Item A", value: 80, kind: "delta" },
            { id: "b", label: "Item B", value: -30, kind: "delta" },
            { id: "end", label: "Cambio neto", value: 50, kind: "total" },
        ]);

        expect(result.usesFocusedAxis).toBe(false);
        expect(result.domain[0]).toBeLessThanOrEqual(0);
    });
});

describe("computeParetoSeries", () => {
    it("sorts raw values descending, normalizes to 100%, and locates 80% threshold", () => {
        const result = computeParetoSeries([
            { id: "small", label: "Small", value: 10 },
            { id: "big", label: "Big", value: 60 },
            { id: "med", label: "Medium", value: 30 },
        ]);

        expect(result.points.map(p => p.id)).toEqual(["big", "med", "small"]);
        expect(result.points[0].sharePercent).toBeCloseTo(60, 5);
        expect(result.points[0].cumulativePercent).toBeCloseTo(60, 5);
        expect(result.points[1].sharePercent).toBeCloseTo(30, 5);
        expect(result.points[1].cumulativePercent).toBeCloseTo(90, 5);
        expect(result.points[2].cumulativePercent).toBe(100);
        expect(result.thresholdIndex).toBe(1);
    });

    it("derives individual shares from pre-aggregated cumulative percentages", () => {
        const result = computeParetoSeries([
            { id: "0", label: "0", cumulativePercent: 0 },
            { id: "1", label: "Top 1", cumulativePercent: 30 },
            { id: "2", label: "Top 2", cumulativePercent: 55 },
            { id: "3", label: "Top 3", cumulativePercent: 82 },
            { id: "4", label: "Top 4", cumulativePercent: 100 },
        ]);

        expect(result.points).toHaveLength(4);
        expect(result.points[0]).toMatchObject({ sharePercent: 30, cumulativePercent: 30 });
        expect(result.points[1]).toMatchObject({ sharePercent: 25, cumulativePercent: 55 });
        expect(result.points[2]).toMatchObject({ sharePercent: 27, cumulativePercent: 82 });
        expect(result.thresholdIndex).toBe(2);
    });
});

describe("calendar Madrid Monday-first grouping", () => {
    it("maps UTC timestamps into Europe/Madrid calendar days across DST", () => {
        expect(toMadridDateKey("2025-03-30T23:30:00Z")).toBe("2025-03-31");
        expect(toMadridDateKey("2025-01-10T00:00:00+01:00")).toBe("2025-01-10");
        expect(toMadridDateKey("2026-05-15")).toBe("2026-05-15");
    });

    it("indexes Monday as 0 and Sunday as 6", () => {
        expect(getMondayWeekdayIndex("2025-01-06")).toBe(0);
        expect(getMondayWeekdayIndex("2025-01-12")).toBe(6);
    });

    it("groups dates into Monday-first weeks and splits multi-year spans into year blocks", () => {
        const layout = buildCalendarWeeks([
            { date: "2025-01-10T00:00:00+01:00", value: 2 },
            { date: "2025-01-11T00:00:00+01:00", value: 1 },
            { date: "2026-11-30T00:00:00+01:00", value: 4 },
        ]);

        expect(layout.blocks).toHaveLength(2);
        expect(layout.blocks[0].label).toBe("2025");
        expect(layout.blocks[1].label).toBe("2026");
        expect(layout.activeDays).toBe(3);
        expect(layout.totalCount).toBe(7);
        expect(layout.maxValue).toBe(4);

        const jan10 = layout.blocks[0].cells.find(c => c.dateKey === "2025-01-10");
        expect(jan10?.weekday).toBe(4);
        expect(jan10?.value).toBe(2);
        expect(layout.blocks[0].monthMarkers[0]?.label).toBe("Ene");
    });

    it("assigns sequential levels monotonically", () => {
        expect(computeSequentialLevel(0, 10)).toBe(0);
        expect(computeSequentialLevel(2, 10)).toBe(1);
        expect(computeSequentialLevel(5, 10)).toBe(2);
        expect(computeSequentialLevel(7, 10)).toBe(3);
        expect(computeSequentialLevel(10, 10)).toBe(4);
    });
});

describe("diverging scale centered at zero", () => {
    it("separates missing from zero and scales positive and negative arms symmetrically", () => {
        const maxAbs = computeDivergingMaxAbs([-24, -4, 0, null, 12, 18]);
        expect(maxAbs).toBe(24);
        expect(computeDivergingLevel(null, maxAbs)).toBe("missing");
        expect(computeDivergingLevel(undefined, maxAbs)).toBe("missing");
        expect(computeDivergingLevel(0, maxAbs)).toBe(0);
        expect(computeDivergingLevel(6, maxAbs)).toBe(1);
        expect(computeDivergingLevel(14, maxAbs)).toBe(2);
        expect(computeDivergingLevel(24, maxAbs)).toBe(3);
        expect(computeDivergingLevel(-6, maxAbs)).toBe(-1);
        expect(computeDivergingLevel(-14, maxAbs)).toBe(-2);
        expect(computeDivergingLevel(-24, maxAbs)).toBe(-3);
    });
});

describe("label helpers", () => {
    it("selects evenly distributed tick indices", () => {
        expect(selectTickIndices(10, 4)).toEqual([0, 3, 6, 9]);
        expect(selectTickIndices(3, 5)).toEqual([0, 1, 2]);
    });

    it("truncates long labels with ellipsis", () => {
        expect(truncateLabel("AK-47 | Redline (Field-Tested)", 14)).toBe("AK-47 | Redli…");
        expect(truncateLabel("Corto", 10)).toBe("Corto");
    });

    it("fits tick labels to the narrowest gap between ticks", () => {
        expect(fitTickLabelChars([0, 100, 140], 400, 12)).toBe(4);
        expect(fitTickLabelChars([0, 200], 400, 12)).toBe(12);
        expect(fitTickLabelChars([0, 10], 400, 12)).toBe(3);
    });
});
