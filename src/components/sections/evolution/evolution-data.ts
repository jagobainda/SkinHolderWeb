import {
    CHART_TOKENS,
    type DrawdownEpisode,
    type DrawdownPoint,
    type LineSeries,
    type PeriodReturnCell,
    type ReferenceLine,
} from "../../charts/index.ts";
import type {
    ChangeDto,
    DrawdownEpisodeDto,
    DrawdownPointDto,
    EvolutionDto,
    Market,
    MarketMap,
    MarketPerformanceDto,
    PerformancePeriod,
    PeriodReturnDto,
    StreaksDto,
} from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy.ts";
import { formatDate } from "../../../lib/format.ts";
import { getOrderedMarkets, MARKET_CHART_TOKEN } from "../../../lib/markets.ts";

const MONTH_COLUMNS = copy.charts.monthsShort.map((label, index) => ({
    key: String(index + 1).padStart(2, "0"),
    label,
}));
const WEEKDAY_COLUMNS = copy.charts.weekdaysMedium.map((label, index) => ({ key: String(index + 1), label }));

const MAX_DAILY_HEATMAP_ROWS = 16;

export function getEvolutionMarkets(evolution: EvolutionDto): Market[] {
    const fromPerf = getOrderedMarkets(evolution.performance);
    if (fromPerf.length > 0) return fromPerf;
    if (evolution.points.length > 0) return getOrderedMarkets(evolution.points[0].values);
    return [];
}

export function resolveDetailMarket(
    markets: readonly Market[],
    performance: MarketMap<MarketPerformanceDto>,
    preferred?: Market | null,
): Market | null {
    if (preferred && markets.includes(preferred)) return preferred;
    const withDrawdown = markets.find(market => (performance[market]?.drawdown.length ?? 0) > 0);
    return withDrawdown ?? markets[0] ?? null;
}

export function buildEvolutionLineSeries(evolution: EvolutionDto, markets: readonly Market[]): LineSeries[] {
    if (evolution.points.length === 0) return [];
    return markets.map(market => ({
        id: market,
        label: copy.common.markets[market],
        colorToken: MARKET_CHART_TOKEN[market],
        note: market === "gamerpay" ? copy.common.markets.gamerpayHistorical : undefined,
        points: evolution.points.map(point => ({
            x: point.registro.date,
            key: String(point.registro.registroId),
            y: point.values[market] ?? null,
        })),
    }));
}

export function buildEvolutionReferenceLines(evolution: EvolutionDto): ReferenceLine[] {
    if (evolution.points.length === 0) return [];
    return [
        {
            id: "invested",
            value: evolution.investedLine,
            label: copy.evolution.series.investedLineLabel,
            colorToken: CHART_TOKENS.invested,
            dashed: true,
            isApproximation: evolution.isApproximation,
        },
    ];
}

export function buildDrawdownChartData(performance: MarketPerformanceDto | undefined): {
    points: DrawdownPoint[];
    worstEpisode: DrawdownEpisode | null;
} {
    if (!performance) return { points: [], worstEpisode: null };

    const points: DrawdownPoint[] = performance.drawdown.flatMap(({ registro, change }) =>
        change.percent === null ? [] : [{ date: registro.date, percent: change.percent, absolute: change.absolute }],
    );

    const episode = performance.maximumDrawdown;
    const worstEpisode: DrawdownEpisode | null =
        episode && episode.change.percent !== null
            ? {
                  peakDate: episode.peak.date,
                  valleyDate: episode.valley.date,
                  recoveryDate: episode.recovery?.date ?? null,
                  maxDropPercent: episode.change.percent,
                  maxDropAbsolute: episode.change.absolute,
              }
            : null;

    return { points, worstEpisode };
}

export interface DrawdownSummaryRow {
    market: Market;
    current: DrawdownPointDto | null;
    currentNullReason: string;
    maximumDrawdown: DrawdownEpisodeDto | null;
}

export function buildDrawdownSummaryRows(evolution: EvolutionDto, markets: readonly Market[]): DrawdownSummaryRow[] {
    const lastRegistroId = evolution.points.at(-1)?.registro.registroId;
    return markets.map(market => {
        const perf = evolution.performance[market];
        const last = perf?.drawdown.at(-1) ?? null;
        return {
            market,
            current: last?.registro.registroId === lastRegistroId ? last : null,
            currentNullReason: last
                ? copy.evolution.drawdown.noValueInLastRegistro
                : copy.evolution.drawdown.noCurrentDrawdown,
            maximumDrawdown: perf?.maximumDrawdown ?? null,
        };
    });
}

function parseDateKey(iso: string): { year: number; month: number; day: number } | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    if (!match) return null;
    return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
    };
}

export function getIsoWeekInfo(iso: string): { isoYear: number; isoWeek: number; weekday: number } | null {
    const parts = parseDateKey(iso);
    if (!parts) return null;
    const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
    const dayOfWeek = utc.getUTCDay() || 7;
    const thursday = new Date(utc.getTime());
    thursday.setUTCDate(utc.getUTCDate() + 4 - dayOfWeek);
    const isoYear = thursday.getUTCFullYear();
    const yearStart = new Date(Date.UTC(isoYear, 0, 1));
    const isoWeek = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return { isoYear, isoWeek, weekday: dayOfWeek };
}

export function formatPeriodLabel(periodStart: string, cadence: PerformancePeriod): string {
    const parts = parseDateKey(periodStart);
    if (!parts) return formatDate(periodStart);
    if (cadence === "month") {
        const monthCol = MONTH_COLUMNS[parts.month - 1];
        return monthCol ? `${monthCol.label} ${parts.year}` : `${parts.month}/${parts.year}`;
    }
    if (cadence === "week") {
        const iso = getIsoWeekInfo(periodStart);
        if (!iso) return formatDate(periodStart);
        const weekTag = `${copy.charts.weekPrefix}${String(iso.isoWeek).padStart(2, "0")} ${iso.isoYear}`;
        return `${weekTag} · ${formatDate(periodStart)}`;
    }
    return formatDate(periodStart);
}

export interface PeriodHeatmapModel {
    cells: PeriodReturnCell[];
    columns: { key: string; label: string }[];
    rows: string[];
    truncated: boolean;
    totalRows: number;
}

export function buildPeriodHeatmapModel(
    periods: readonly PeriodReturnDto[],
    cadence: PerformancePeriod,
): PeriodHeatmapModel {
    if (periods.length === 0) {
        return { cells: [], columns: [], rows: [], truncated: false, totalRows: 0 };
    }

    if (cadence === "month") {
        const rowSet = new Set<string>();
        const cells: PeriodReturnCell[] = [];

        for (const period of periods) {
            const parts = parseDateKey(period.periodStart);
            if (!parts) continue;
            const yearKey = String(parts.year);
            const monthKey = String(parts.month).padStart(2, "0");
            const col = MONTH_COLUMNS[parts.month - 1];
            if (!col) continue;
            rowSet.add(yearKey);
            cells.push({
                id: `${yearKey}-${monthKey}`,
                periodStart: period.periodStart,
                rowKey: yearKey,
                colKey: col.key,
                colLabel: col.label,
                value: period.change?.percent ?? null,
                secondaryValue: period.change?.absolute ?? null,
            });
        }

        const rows = Array.from(rowSet).sort();
        return {
            cells,
            columns: MONTH_COLUMNS.map(col => ({ key: col.key, label: col.label })),
            rows,
            truncated: false,
            totalRows: rows.length,
        };
    }

    if (cadence === "week") {
        const rowEntries = new Map<string, number>();
        let maxSlot = 13;
        const cells: PeriodReturnCell[] = [];

        for (const period of periods) {
            const iso = getIsoWeekInfo(period.periodStart);
            if (!iso) continue;
            const quarter = Math.min(4, Math.floor((iso.isoWeek - 1) / 13) + 1);
            const slot = iso.isoWeek - (quarter - 1) * 13;
            if (slot > maxSlot) maxSlot = slot;
            const rowKey = `${String(iso.isoYear).slice(-2)} ${copy.charts.quarterPrefix}${quarter}`;
            rowEntries.set(rowKey, iso.isoYear * 10 + quarter);
            const colKey = String(slot);
            cells.push({
                id: `${iso.isoYear}-W${iso.isoWeek}`,
                periodStart: period.periodStart,
                rowKey,
                colKey,
                colLabel: `${copy.charts.weekPrefix}${slot}`,
                value: period.change?.percent ?? null,
                secondaryValue: period.change?.absolute ?? null,
            });
        }

        const rows = Array.from(rowEntries.entries())
            .sort((a, b) => a[1] - b[1])
            .map(([key]) => key);
        const columns = Array.from({ length: maxSlot }, (_, idx) => ({
            key: String(idx + 1),
            label: `${copy.charts.weekPrefix}${idx + 1}`,
        }));

        return { cells, columns, rows, truncated: false, totalRows: rows.length };
    }

    const rowOrder = new Map<string, number>();
    const allCells: PeriodReturnCell[] = [];

    for (const period of periods) {
        const iso = getIsoWeekInfo(period.periodStart);
        if (!iso) continue;
        const rowKey = `${String(iso.isoYear).slice(-2)}-S${String(iso.isoWeek).padStart(2, "0")}`;
        rowOrder.set(rowKey, iso.isoYear * 100 + iso.isoWeek);
        const col = WEEKDAY_COLUMNS[iso.weekday - 1];
        if (!col) continue;
        allCells.push({
            id: period.periodStart.slice(0, 10),
            periodStart: period.periodStart,
            rowKey,
            colKey: col.key,
            colLabel: col.label,
            value: period.change?.percent ?? null,
            secondaryValue: period.change?.absolute ?? null,
        });
    }

    const sortedRows = Array.from(rowOrder.entries())
        .sort((a, b) => a[1] - b[1])
        .map(([key]) => key);
    const truncated = sortedRows.length > MAX_DAILY_HEATMAP_ROWS;
    const visibleRows = truncated ? sortedRows.slice(-MAX_DAILY_HEATMAP_ROWS) : sortedRows;
    const visibleSet = new Set(visibleRows);

    return {
        cells: allCells.filter(cell => visibleSet.has(cell.rowKey)),
        columns: WEEKDAY_COLUMNS.map(col => ({ key: col.key, label: col.label })),
        rows: visibleRows,
        truncated,
        totalRows: sortedRows.length,
    };
}

export interface PerformanceSummaryRow {
    market: Market;
    best: PeriodReturnDto | null;
    worst: PeriodReturnDto | null;
    volatility: number | null;
    positivePercent: number | null;
    streaks: StreaksDto;
    totalPeriods: number;
    validReturnsCount: number;
}

export function buildPerformanceSummaryRows(
    evolution: EvolutionDto,
    markets: readonly Market[],
    cadence: PerformancePeriod,
): PerformanceSummaryRow[] {
    return markets.map(market => {
        const periodData = evolution.performance[market]?.byPeriod[cadence];
        const periods = periodData?.periods ?? [];
        const validReturnsCount = periods.filter(p => p.change !== null).length;

        return {
            market,
            best: periodData?.best ?? null,
            worst: periodData?.worst ?? null,
            volatility: periodData?.volatility ?? null,
            positivePercent: periodData?.positivePercent ?? null,
            streaks: periodData?.streaks ?? { longestPositive: 0, longestNegative: 0, current: 0 },
            totalPeriods: periods.length,
            validReturnsCount,
        };
    });
}

export interface EvolutionPointRow {
    registroId: number;
    date: string;
    periodStart: string | null;
    values: MarketMap<number | null>;
}

export function buildEvolutionPointRows(evolution: EvolutionDto): EvolutionPointRow[] {
    return [...evolution.points].reverse().map(point => ({
        registroId: point.registro.registroId,
        date: point.registro.date,
        periodStart: point.periodStart,
        values: point.values,
    }));
}

export interface PeriodDetailRow {
    id: string;
    periodStart: string;
    periodLabel: string;
    closeRegistroId: number;
    closeDate: string;
    change: ChangeDto | null;
}

export function buildPeriodDetailRows(
    periods: readonly PeriodReturnDto[],
    cadence: PerformancePeriod,
): PeriodDetailRow[] {
    return [...periods].reverse().map(period => ({
        id: `${period.periodStart}-${period.close.registroId}`,
        periodStart: period.periodStart,
        periodLabel: formatPeriodLabel(period.periodStart, cadence),
        closeRegistroId: period.close.registroId,
        closeDate: period.close.date,
        change: period.change,
    }));
}
