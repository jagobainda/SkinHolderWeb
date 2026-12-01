import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { copy } from "../../lib/copy";
import { ChartFrame } from "./ChartFrame";
import { ChartTooltip } from "./ChartTooltip";
import { defaultFormatSignedMoney, defaultFormatSignedPercent } from "./formatters";
import { computeDivergingLevel, computeDivergingMaxAbs, estimateLabelWidth, type DivergingLevel } from "./math";
import { useChartWidth } from "./use-chart-width";
import {
    CHART_TOKENS,
    type ChartTableColumn,
    type ChartTableRow,
    type ChartTooltipEntry,
    type PeriodHeatmapProps,
    type PeriodReturnCell,
} from "./types";

const CELL_GAP = 2;
const MARGIN_LEFT = 54;
const MARGIN_RIGHT = 8;
const HEADER_HEIGHT = 26;
const ROW_HEIGHT = 36;

const WASH_OPACITY: Record<1 | 2 | 3, number> = {
    1: 0.14,
    2: 0.25,
    3: 0.36,
};

const STRIPE_OPACITY: Record<1 | 2 | 3, number> = {
    1: 0.55,
    2: 0.8,
    3: 1,
};

function formatCompactSignedPercent(value: number): string {
    if (value === 0) {
        return "0,0%";
    }
    const sign = value > 0 ? "+" : "−";
    return `${sign}${Math.abs(value).toFixed(1).replace(".", ",")}%`;
}

export function PeriodHeatmap({
    title,
    description,
    meta,
    status = "ready",
    errorMessage,
    emptyMessage,
    onRetry,
    className,
    cells,
    columns,
    rows,
    positiveColorToken = CHART_TOKENS.positive,
    negativeColorToken = CHART_TOKENS.negative,
    neutralColorToken = CHART_TOKENS.neutral,
    formatValue = defaultFormatSignedPercent,
    formatSecondary = defaultFormatSignedMoney,
}: PeriodHeatmapProps) {
    const titleId = useId();
    const descId = useId();
    const { ref: chartRef, width: chartWidth } = useChartWidth();
    const [activePos, setActivePos] = useState<{ row: number; col: number } | null>(null);

    const resolvedRows = useMemo(() => {
        if (rows && rows.length > 0) {
            return [...rows];
        }
        const seen = new Set<string>();
        const list: string[] = [];
        for (const c of cells) {
            if (!seen.has(c.rowKey)) {
                seen.add(c.rowKey);
                list.push(c.rowKey);
            }
        }
        return list;
    }, [rows, cells]);

    const resolvedCols = useMemo(() => {
        if (columns && columns.length > 0) {
            return [...columns];
        }
        const seen = new Set<string>();
        const list: { key: string; label: string }[] = [];
        for (const c of cells) {
            if (!seen.has(c.colKey)) {
                seen.add(c.colKey);
                list.push({ key: c.colKey, label: c.colLabel });
            }
        }
        return list;
    }, [columns, cells]);

    const cellMap = useMemo(() => {
        const map = new Map<string, PeriodReturnCell>();
        for (const c of cells) {
            map.set(`${c.rowKey}::${c.colKey}`, c);
        }
        return map;
    }, [cells]);

    const hasData = cells.length > 0 && resolvedRows.length > 0 && resolvedCols.length > 0;
    const maxAbs = useMemo(() => computeDivergingMaxAbs(cells.map(c => c.value)), [cells]);

    const gridWidth = chartWidth - MARGIN_LEFT - MARGIN_RIGHT;
    const colCount = Math.max(1, resolvedCols.length);
    const cellWidth = (gridWidth - CELL_GAP * (colCount - 1)) / colCount;
    const showCellText = cellWidth >= 46;
    const widestColumnLabel = Math.max(0, ...resolvedCols.map(col => estimateLabelWidth(col.label)));
    const columnLabelStride = Math.max(1, Math.ceil((widestColumnLabel + 4) / (cellWidth + CELL_GAP)));
    const cellHeight = showCellText ? ROW_HEIGHT : 22;
    const svgHeight = Math.max(100, HEADER_HEIGHT + resolvedRows.length * (cellHeight + CELL_GAP) + 8);

    const resolveStyle = (
        level: DivergingLevel,
    ): { fill: string; fillOpacity: number; stripe?: string; stripeOpacity?: number } => {
        if (level === "missing") {
            return { fill: CHART_TOKENS.paper, fillOpacity: 1 };
        }
        if (level === 0) {
            return { fill: neutralColorToken, fillOpacity: 0.28 };
        }
        const mag = Math.abs(level) as 1 | 2 | 3;
        const token = level > 0 ? positiveColorToken : negativeColorToken;
        return {
            fill: token,
            fillOpacity: WASH_OPACITY[mag],
            stripe: token,
            stripeOpacity: STRIPE_OPACITY[mag],
        };
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (!hasData) {
            return;
        }
        const rMax = resolvedRows.length - 1;
        const cMax = resolvedCols.length - 1;
        if (event.key === "ArrowRight") {
            event.preventDefault();
            setActivePos(prev =>
                prev === null ? { row: 0, col: 0 } : { row: prev.row, col: Math.min(cMax, prev.col + 1) },
            );
        } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            setActivePos(prev =>
                prev === null ? { row: 0, col: cMax } : { row: prev.row, col: Math.max(0, prev.col - 1) },
            );
        } else if (event.key === "ArrowDown") {
            event.preventDefault();
            setActivePos(prev =>
                prev === null ? { row: 0, col: 0 } : { row: Math.min(rMax, prev.row + 1), col: prev.col },
            );
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActivePos(prev =>
                prev === null ? { row: rMax, col: 0 } : { row: Math.max(0, prev.row - 1), col: prev.col },
            );
        } else if (event.key === "Escape") {
            setActivePos(null);
        }
    };

    const activeRowKey = activePos ? resolvedRows[activePos.row] : null;
    const activeCol = activePos ? resolvedCols[activePos.col] : null;
    const activeCell = activeRowKey && activeCol ? (cellMap.get(`${activeRowKey}::${activeCol.key}`) ?? null) : null;

    const tooltipHeading = activeRowKey && activeCol ? `${activeCol.label} ${activeRowKey}` : null;
    const tooltipEntries = useMemo<ChartTooltipEntry[]>(() => {
        if (!activeRowKey || !activeCol) {
            return [];
        }
        if (!activeCell || activeCell.value === null) {
            return [
                {
                    id: "missing",
                    label: copy.charts.periodAxis,
                    value: copy.charts.noValue,
                    colorToken: CHART_TOKENS.muted,
                },
            ];
        }
        const entries: ChartTooltipEntry[] = [
            {
                id: "return",
                label: copy.charts.percentAxis,
                value: formatValue(activeCell.value),
                colorToken:
                    activeCell.value > 0
                        ? positiveColorToken
                        : activeCell.value < 0
                          ? negativeColorToken
                          : neutralColorToken,
            },
        ];
        if (typeof activeCell.secondaryValue === "number") {
            entries.push({
                id: "abs",
                label: copy.charts.waterfallDelta,
                value: formatSecondary(activeCell.secondaryValue),
                colorToken: CHART_TOKENS.muted,
            });
        }
        return entries;
    }, [
        activeRowKey,
        activeCol,
        activeCell,
        formatValue,
        formatSecondary,
        positiveColorToken,
        negativeColorToken,
        neutralColorToken,
    ]);

    const tooltipAlign: "left" | "right" =
        activePos !== null && activePos.col > resolvedCols.length * 0.55 ? "left" : "right";

    const scaleLegend = (
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-(--color-muted)">
            <div className="inline-flex items-center gap-1.5">
                <span>−</span>
                <svg width={98} height={12} viewBox="0 0 98 12" aria-hidden="true" className="shrink-0">
                    {([3, 2, 1] as const).map((mag, idx) => (
                        <g key={`neg-${mag}`}>
                            <rect
                                x={idx * 14}
                                y={1}
                                width={11}
                                height={10}
                                fill={negativeColorToken}
                                fillOpacity={WASH_OPACITY[mag]}
                            />
                            <rect
                                x={idx * 14}
                                y={1}
                                width={11}
                                height={2.5}
                                fill={negativeColorToken}
                                fillOpacity={STRIPE_OPACITY[mag]}
                            />
                        </g>
                    ))}
                    <rect x={43} y={1} width={11} height={10} fill={neutralColorToken} fillOpacity={0.35} />
                    {([1, 2, 3] as const).map((mag, idx) => (
                        <g key={`pos-${mag}`}>
                            <rect
                                x={57 + idx * 14}
                                y={1}
                                width={11}
                                height={10}
                                fill={positiveColorToken}
                                fillOpacity={WASH_OPACITY[mag]}
                            />
                            <rect
                                x={57 + idx * 14}
                                y={1}
                                width={11}
                                height={2.5}
                                fill={positiveColorToken}
                                fillOpacity={STRIPE_OPACITY[mag]}
                            />
                        </g>
                    ))}
                </svg>
                <span>+</span>
            </div>
            <div className="inline-flex items-center gap-1">
                <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
                    <rect
                        x={1}
                        y={1}
                        width={10}
                        height={10}
                        fill={CHART_TOKENS.paper}
                        stroke={CHART_TOKENS.rule}
                        strokeWidth={1}
                    />
                </svg>
                <span>{copy.charts.noValue}</span>
            </div>
        </div>
    );

    const tableColumns = useMemo<ChartTableColumn[]>(() => {
        const cols: ChartTableColumn[] = [{ key: "row", label: copy.charts.periodAxis, align: "left" }];
        for (const col of resolvedCols) {
            cols.push({ key: col.key, label: col.label, align: "right" });
        }
        return cols;
    }, [resolvedCols]);

    const tableRows = useMemo<ChartTableRow[]>(
        () =>
            resolvedRows.map(rowKey => {
                const rowCells: Record<string, string> = { row: rowKey };
                for (const col of resolvedCols) {
                    const found = cellMap.get(`${rowKey}::${col.key}`);
                    rowCells[col.key] =
                        found && found.value !== null ? formatValue(found.value) : copy.charts.noDataDash;
                }
                return { id: rowKey, cells: rowCells };
            }),
        [resolvedRows, resolvedCols, cellMap, formatValue],
    );

    const srSummary = useMemo(() => {
        if (!hasData) {
            return emptyMessage ?? copy.charts.empty;
        }
        const valid = cells.filter((c): c is PeriodReturnCell & { value: number } => c.value !== null);
        if (valid.length === 0) {
            return copy.charts.summaries.periodsWithoutData(title);
        }
        const best = valid.reduce((a, b) => (b.value > a.value ? b : a));
        const worst = valid.reduce((a, b) => (b.value < a.value ? b : a));
        return copy.charts.summaries.periodHeatmap(
            title,
            valid.length,
            `${best.colLabel} ${best.rowKey} (${formatValue(best.value)})`,
            `${worst.colLabel} ${worst.rowKey} (${formatValue(worst.value)})`,
        );
    }, [hasData, cells, title, formatValue, emptyMessage]);

    return (
        <ChartFrame
            title={title}
            description={description}
            meta={meta}
            status={status}
            errorMessage={errorMessage}
            emptyMessage={emptyMessage}
            onRetry={onRetry}
            scaleLegend={scaleLegend}
            tableColumns={tableColumns}
            tableRows={tableRows}
            srSummary={srSummary}
            hasData={hasData}
            className={className}
        >
            <ChartTooltip heading={tooltipHeading} entries={tooltipEntries} align={tooltipAlign} />
            <div
                ref={chartRef}
                tabIndex={0}
                role="group"
                aria-label={`${title}. ${copy.charts.keyboardHint}`}
                onKeyDown={handleKeyDown}
                onBlur={() => setActivePos(null)}
                className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-accent)"
            >
                <svg
                    viewBox={`0 0 ${chartWidth} ${svgHeight}`}
                    role="img"
                    aria-labelledby={titleId}
                    aria-describedby={descId}
                    className="block h-auto w-full select-none"
                >
                    <title id={titleId}>{title}</title>
                    <desc id={descId}>{srSummary}</desc>

                    <g aria-hidden="true">
                        {resolvedCols.map((col, colIdx) => {
                            if (colIdx % columnLabelStride !== 0) {
                                return null;
                            }
                            const x = MARGIN_LEFT + colIdx * (cellWidth + CELL_GAP) + cellWidth / 2;
                            return (
                                <text
                                    key={col.key}
                                    x={x}
                                    y={15}
                                    textAnchor="middle"
                                    fontSize={11}
                                    fontWeight={600}
                                    fill={CHART_TOKENS.muted}
                                >
                                    {col.label}
                                </text>
                            );
                        })}
                    </g>

                    {resolvedRows.map((rowKey, rowIdx) => {
                        const y = HEADER_HEIGHT + rowIdx * (cellHeight + CELL_GAP);
                        return (
                            <g key={rowKey} className="tabular-nums">
                                <text
                                    x={MARGIN_LEFT - 10}
                                    y={y + cellHeight / 2 + 4}
                                    textAnchor="end"
                                    fontSize={11}
                                    fontWeight={600}
                                    fill={CHART_TOKENS.ink}
                                >
                                    {rowKey}
                                </text>

                                {resolvedCols.map((col, colIdx) => {
                                    const x = MARGIN_LEFT + colIdx * (cellWidth + CELL_GAP);
                                    const cell = cellMap.get(`${rowKey}::${col.key}`);
                                    const val = cell?.value ?? null;
                                    const level = computeDivergingLevel(val, maxAbs);
                                    const visual = resolveStyle(level);
                                    const isActive = activePos?.row === rowIdx && activePos?.col === colIdx;

                                    return (
                                        <g
                                            key={`${rowKey}-${col.key}`}
                                            onMouseEnter={() => setActivePos({ row: rowIdx, col: colIdx })}
                                            onMouseLeave={() => setActivePos(null)}
                                        >
                                            <rect
                                                x={x}
                                                y={y}
                                                width={cellWidth}
                                                height={cellHeight}
                                                fill={visual.fill}
                                                fillOpacity={visual.fillOpacity}
                                                stroke={
                                                    isActive
                                                        ? CHART_TOKENS.ink
                                                        : level === "missing"
                                                          ? CHART_TOKENS.rule
                                                          : undefined
                                                }
                                                strokeWidth={isActive ? 1.5 : level === "missing" ? 1 : undefined}
                                            />
                                            {visual.stripe ? (
                                                <rect
                                                    x={x}
                                                    y={y}
                                                    width={cellWidth}
                                                    height={3}
                                                    fill={visual.stripe}
                                                    fillOpacity={visual.stripeOpacity}
                                                />
                                            ) : null}
                                            {showCellText ? (
                                                <text
                                                    x={x + cellWidth / 2}
                                                    y={y + cellHeight / 2 + 5}
                                                    textAnchor="middle"
                                                    fontSize={11}
                                                    fontWeight={val === null ? 500 : 600}
                                                    fill={val === null ? CHART_TOKENS.muted : CHART_TOKENS.ink}
                                                >
                                                    {val === null
                                                        ? copy.charts.noDataDash
                                                        : formatCompactSignedPercent(val)}
                                                </text>
                                            ) : null}
                                        </g>
                                    );
                                })}
                            </g>
                        );
                    })}
                </svg>
            </div>
        </ChartFrame>
    );
}
