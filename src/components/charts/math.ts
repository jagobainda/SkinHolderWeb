import { extent } from "d3-array";
import { copy } from "../../lib/copy";
import type {
    CalendarDayDatum,
    ParetoComputedPoint,
    ParetoItemInput,
    WaterfallBarLayout,
    WaterfallStep,
} from "./types";

const MADRID_TIME_ZONE = "Europe/Madrid";

const madridPartsFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: MADRID_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

export interface NumericDomainOptions {
    includeZero?: boolean;
    paddingRatio?: number;
    maxUpper?: number;
    minLower?: number;
}

export function computeNumericDomain(
    values: readonly (number | null | undefined)[],
    options: NumericDomainOptions = {},
): [number, number] {
    const finite = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    if (finite.length === 0) {
        return [0, 1];
    }

    const [rawMin, rawMax] = extent(finite) as [number, number];
    let minVal = options.includeZero ? Math.min(0, rawMin) : rawMin;
    let maxVal = options.includeZero ? Math.max(0, rawMax) : rawMax;

    if (minVal === maxVal) {
        const delta = Math.abs(minVal) * 0.1 || 1;
        minVal = options.includeZero && minVal >= 0 ? 0 : minVal - delta;
        maxVal = options.includeZero && maxVal <= 0 ? 0 : maxVal + delta;
    } else {
        const ratio = options.paddingRatio ?? 0.06;
        const span = maxVal - minVal;
        if (!options.includeZero || minVal < 0) {
            minVal -= span * ratio;
        }
        if (!options.includeZero || maxVal > 0) {
            maxVal += span * ratio;
        }
    }

    if (options.minLower !== undefined) {
        minVal = Math.min(minVal, options.minLower);
    }
    if (options.maxUpper !== undefined) {
        maxVal = Math.max(maxVal, options.maxUpper);
    }

    return [minVal, maxVal];
}

export function computeTimeDomain(dates: readonly Date[]): [Date, Date] {
    const valid = dates.filter(d => !Number.isNaN(d.getTime()));
    if (valid.length === 0) {
        const now = new Date();
        return [now, new Date(now.getTime() + 86400000)];
    }
    const [minDate, maxDate] = extent(valid) as [Date, Date];
    if (minDate.getTime() === maxDate.getTime()) {
        return [new Date(minDate.getTime() - 43200000), new Date(maxDate.getTime() + 43200000)];
    }
    return [minDate, maxDate];
}

export function selectTickIndices(count: number, maxTicks: number): number[] {
    if (count <= 0 || maxTicks <= 0) {
        return [];
    }
    if (count <= maxTicks) {
        return Array.from({ length: count }, (_, idx) => idx);
    }
    if (maxTicks === 1) {
        return [0];
    }
    const indices: number[] = [];
    const step = (count - 1) / (maxTicks - 1);
    for (let i = 0; i < maxTicks; i++) {
        const next = Math.round(i * step);
        if (indices.length === 0 || indices[indices.length - 1] !== next) {
            indices.push(next);
        }
    }
    return indices;
}

export const LABEL_CHAR_WIDTH = 6.6;

export function estimateLabelWidth(text: string): number {
    return text.length * LABEL_CHAR_WIDTH;
}

export function fitTickLabelChars(positions: readonly number[], fallbackGap: number, maxChars: number): number {
    let gap = fallbackGap;
    for (let i = 1; i < positions.length; i++) {
        gap = Math.min(gap, positions[i] - positions[i - 1]);
    }
    return Math.max(3, Math.min(maxChars, Math.floor((gap - 8) / LABEL_CHAR_WIDTH)));
}

export function truncateLabel(text: string, maxChars: number): string {
    if (text.length <= maxChars) {
        return text;
    }
    if (maxChars <= 1) {
        return "…";
    }
    return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

export function toMadridDateKey(input: string | Date): string {
    if (typeof input === "string") {
        const directDate = /^(\d{4}-\d{2}-\d{2})$/.exec(input.trim());
        if (directDate) {
            return directDate[1];
        }
    }
    const date = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(date.getTime())) {
        return "";
    }
    const parts = madridPartsFormatter.formatToParts(date);
    const year = parts.find(p => p.type === "year")?.value ?? "0000";
    const month = parts.find(p => p.type === "month")?.value ?? "01";
    const day = parts.find(p => p.type === "day")?.value ?? "01";
    return `${year}-${month}-${day}`;
}

function parseDateKeyUtc(key: string): Date {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

function formatUtcDateKey(date: Date): string {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function addUtcDays(date: Date, days: number): Date {
    const next = new Date(date.getTime());
    next.setUTCDate(next.getUTCDate() + days);
    return next;
}

export function getMondayWeekdayIndex(dateKey: string): number {
    const utc = parseDateKeyUtc(dateKey);
    return (utc.getUTCDay() + 6) % 7;
}

export interface CalendarCell {
    dateKey: string;
    value: number;
    level: 0 | 1 | 2 | 3 | 4;
    weekday: number;
    weekIndex: number;
    inRange: boolean;
}

export interface CalendarMonthMarker {
    monthIndex: number;
    label: string;
    weekIndex: number;
}

export interface CalendarYearBlock {
    label: string;
    weeksCount: number;
    cells: CalendarCell[];
    monthMarkers: CalendarMonthMarker[];
}

export interface CalendarLayout {
    blocks: CalendarYearBlock[];
    maxValue: number;
    activeDays: number;
    totalCount: number;
}

export function computeSequentialLevel(value: number, maxValue: number): 0 | 1 | 2 | 3 | 4 {
    if (value <= 0 || maxValue <= 0) {
        return 0;
    }
    const ratio = value / maxValue;
    if (ratio <= 0.25) {
        return 1;
    }
    if (ratio <= 0.5) {
        return 2;
    }
    if (ratio <= 0.75) {
        return 3;
    }
    return 4;
}

function buildSingleCalendarBlock(
    label: string,
    startKey: string,
    endKey: string,
    valueMap: Map<string, number>,
    maxValue: number,
): CalendarYearBlock {
    const startUtc = parseDateKeyUtc(startKey);
    const endUtc = parseDateKeyUtc(endKey);
    const startDow = (startUtc.getUTCDay() + 6) % 7;
    const endDow = (endUtc.getUTCDay() + 6) % 7;

    const gridStart = addUtcDays(startUtc, -startDow);
    const gridEnd = addUtcDays(endUtc, 6 - endDow);

    const cells: CalendarCell[] = [];
    const monthMarkers: CalendarMonthMarker[] = [];
    const seenMonths = new Set<string>();

    let cursor = gridStart;
    let dayOffset = 0;

    while (cursor.getTime() <= gridEnd.getTime()) {
        const key = formatUtcDateKey(cursor);
        const weekIndex = Math.floor(dayOffset / 7);
        const weekday = dayOffset % 7;
        const inRange = key >= startKey && key <= endKey;
        const value = inRange ? (valueMap.get(key) ?? 0) : 0;

        cells.push({
            dateKey: key,
            value,
            level: inRange ? computeSequentialLevel(value, maxValue) : 0,
            weekday,
            weekIndex,
            inRange,
        });

        if (inRange) {
            const yearMonth = key.slice(0, 7);
            if (!seenMonths.has(yearMonth)) {
                seenMonths.add(yearMonth);
                const monthIndex = Number(key.slice(5, 7)) - 1;
                const prev = monthMarkers[monthMarkers.length - 1];
                if (!prev || weekIndex - prev.weekIndex >= 3) {
                    monthMarkers.push({
                        monthIndex,
                        label: copy.charts.monthsShort[monthIndex] ?? "",
                        weekIndex,
                    });
                }
            }
        }

        cursor = addUtcDays(cursor, 1);
        dayOffset += 1;
    }

    return {
        label,
        weeksCount: Math.ceil(dayOffset / 7),
        cells,
        monthMarkers,
    };
}

export function buildCalendarWeeks(
    days: readonly CalendarDayDatum[],
    fromDate?: string,
    toDate?: string,
): CalendarLayout {
    const valueMap = new Map<string, number>();
    let maxValue = 0;
    let totalCount = 0;
    let activeDays = 0;

    for (const item of days) {
        const key = toMadridDateKey(item.date);
        if (!key) {
            continue;
        }
        const nextVal = (valueMap.get(key) ?? 0) + item.value;
        valueMap.set(key, nextVal);
    }

    const sortedKeys = Array.from(valueMap.keys()).sort();
    for (const key of sortedKeys) {
        const val = valueMap.get(key) ?? 0;
        if (val > 0) {
            activeDays += 1;
            totalCount += val;
            if (val > maxValue) {
                maxValue = val;
            }
        }
    }

    const resolvedStart = fromDate ? toMadridDateKey(fromDate) : sortedKeys[0];
    const resolvedEnd = toDate ? toMadridDateKey(toDate) : sortedKeys[sortedKeys.length - 1];

    if (!resolvedStart || !resolvedEnd || resolvedStart > resolvedEnd) {
        return { blocks: [], maxValue: 0, activeDays: 0, totalCount: 0 };
    }

    const startUtc = parseDateKeyUtc(resolvedStart);
    const endUtc = parseDateKeyUtc(resolvedEnd);
    const totalDays = Math.round((endUtc.getTime() - startUtc.getTime()) / 86400000) + 1;

    if (totalDays <= 370) {
        const startYear = resolvedStart.slice(0, 4);
        const endYear = resolvedEnd.slice(0, 4);
        const blockLabel = startYear === endYear ? startYear : `${startYear}–${endYear}`;
        return {
            blocks: [buildSingleCalendarBlock(blockLabel, resolvedStart, resolvedEnd, valueMap, maxValue)],
            maxValue,
            activeDays,
            totalCount,
        };
    }

    const firstYear = Number(resolvedStart.slice(0, 4));
    const lastYear = Number(resolvedEnd.slice(0, 4));
    const blocks: CalendarYearBlock[] = [];

    for (let year = firstYear; year <= lastYear; year++) {
        const yearStart = year === firstYear ? resolvedStart : `${year}-01-01`;
        const yearEnd = year === lastYear ? resolvedEnd : `${year}-12-31`;
        blocks.push(buildSingleCalendarBlock(String(year), yearStart, yearEnd, valueMap, maxValue));
    }

    return { blocks, maxValue, activeDays, totalCount };
}

export type DivergingLevel = "missing" | -3 | -2 | -1 | 0 | 1 | 2 | 3;

export function computeDivergingMaxAbs(values: readonly (number | null | undefined)[]): number {
    let maxAbs = 0;
    for (const val of values) {
        if (typeof val === "number" && Number.isFinite(val)) {
            const abs = Math.abs(val);
            if (abs > maxAbs) {
                maxAbs = abs;
            }
        }
    }
    return maxAbs;
}

export function computeDivergingLevel(value: number | null | undefined, maxAbs: number): DivergingLevel {
    if (value === null || value === undefined || !Number.isFinite(value)) {
        return "missing";
    }
    if (value === 0 || maxAbs <= 0) {
        return 0;
    }
    const ratio = Math.min(1, Math.abs(value) / maxAbs);
    const magnitude: 1 | 2 | 3 = ratio <= 1 / 3 ? 1 : ratio <= 2 / 3 ? 2 : 3;
    return value > 0 ? magnitude : (-magnitude as -1 | -2 | -3);
}

export interface WaterfallLayoutResult {
    bars: WaterfallBarLayout[];
    domain: [number, number];
    usesFocusedAxis: boolean;
}

export function computeWaterfallBars(steps: readonly WaterfallStep[]): WaterfallLayoutResult {
    const bars: WaterfallBarLayout[] = [];
    let running = 0;

    for (const step of steps) {
        const isApprox = Boolean(step.isApproximation);
        if (step.kind === "start") {
            const from = 0;
            const to = step.value;
            running = to;
            bars.push({
                id: step.id,
                label: step.label,
                kind: step.kind,
                value: step.value,
                from,
                to,
                min: Math.min(from, to),
                max: Math.max(from, to),
                isApproximation: isApprox,
            });
        } else if (step.kind === "total") {
            const from = 0;
            const to = step.value;
            running = to;
            bars.push({
                id: step.id,
                label: step.label,
                kind: step.kind,
                value: step.value,
                from,
                to,
                min: Math.min(from, to),
                max: Math.max(from, to),
                isApproximation: isApprox,
            });
        } else {
            const from = running;
            const to = running + step.value;
            running = to;
            bars.push({
                id: step.id,
                label: step.label,
                kind: step.kind,
                value: step.value,
                from,
                to,
                min: Math.min(from, to),
                max: Math.max(from, to),
                isApproximation: isApprox,
            });
        }
    }

    if (bars.length === 0) {
        return { bars: [], domain: [0, 1], usesFocusedAxis: false };
    }

    const floating = bars.filter(b => b.kind === "delta" || b.kind === "residual");
    const hasStart = bars.some(b => b.kind === "start");
    const floatingValues = floating.flatMap(b => [b.from, b.to]);
    const anchorTops = bars.filter(b => b.kind === "start" || b.kind === "total").map(b => b.to);

    if (hasStart && floatingValues.length > 0) {
        const bridgePoints = [...floatingValues, ...anchorTops];
        const [bridgeMin, bridgeMax] = extent(bridgePoints) as [number, number];
        const bridgeSpan = Math.max(bridgeMax - bridgeMin, 1);
        const maxAnchor = Math.max(...anchorTops.map(Math.abs), 1);

        if (bridgeMin > 0 && bridgeSpan / maxAnchor < 0.28) {
            const pad = bridgeSpan * 0.24;
            const lower = Math.max(0, bridgeMin - pad);
            const upper = bridgeMax + pad;
            return {
                bars,
                domain: [lower, upper],
                usesFocusedAxis: lower > 0,
            };
        }
    }

    const allValues = bars.flatMap(b => [b.from, b.to]);
    const domain = computeNumericDomain(allValues, { includeZero: true, paddingRatio: 0.1 });
    return { bars, domain, usesFocusedAxis: false };
}

export interface ParetoSeriesResult {
    points: ParetoComputedPoint[];
    thresholdIndex: number;
}

export function computeParetoSeries(items: readonly ParetoItemInput[], thresholdPercent = 80): ParetoSeriesResult {
    if (items.length === 0) {
        return { points: [], thresholdIndex: -1 };
    }

    const hasCumulative = items.every(item => typeof item.cumulativePercent === "number");
    const points: ParetoComputedPoint[] = [];

    if (hasCumulative) {
        let prevCumulative = 0;
        let idx = 0;
        for (const item of items) {
            const cum = Math.max(0, Math.min(100, item.cumulativePercent ?? 0));
            if (
                idx === 0 &&
                cum === 0 &&
                items.length > 1 &&
                item.value === undefined &&
                item.sharePercent === undefined
            ) {
                prevCumulative = 0;
                continue;
            }
            const share =
                typeof item.sharePercent === "number"
                    ? Math.max(0, item.sharePercent)
                    : Math.max(0, cum - prevCumulative);
            points.push({
                id: item.id,
                index: idx + 1,
                label: item.label,
                value: typeof item.value === "number" ? item.value : null,
                sharePercent: share,
                cumulativePercent: cum,
            });
            prevCumulative = cum;
            idx += 1;
        }
    } else {
        const positiveItems = items
            .map(item => ({
                ...item,
                numericValue:
                    typeof item.value === "number" && Number.isFinite(item.value) ? Math.max(0, item.value) : 0,
            }))
            .filter(item => item.numericValue > 0)
            .sort((a, b) => b.numericValue - a.numericValue);

        const total = positiveItems.reduce((sum, item) => sum + item.numericValue, 0);
        if (total <= 0) {
            return { points: [], thresholdIndex: -1 };
        }

        let running = 0;
        positiveItems.forEach((item, idx) => {
            const share = (item.numericValue / total) * 100;
            running = idx === positiveItems.length - 1 ? 100 : Math.min(100, running + share);
            points.push({
                id: item.id,
                index: idx + 1,
                label: item.label,
                value: item.numericValue,
                sharePercent: share,
                cumulativePercent: running,
            });
        });
    }

    const thresholdIndex = points.findIndex(p => p.cumulativePercent >= thresholdPercent);
    return { points, thresholdIndex };
}
