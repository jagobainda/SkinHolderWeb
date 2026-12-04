import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { copy } from "../../lib/copy";
import { ChartFrame } from "./ChartFrame";
import { ChartTooltip } from "./ChartTooltip";
import { defaultFormatInteger, formatMadridDate } from "./formatters";
import { buildCalendarWeeks, estimateLabelWidth, type CalendarCell } from "./math";
import { useChartWidth } from "./use-chart-width";
import {
    CHART_TOKENS,
    type CalendarHeatmapProps,
    type ChartTableColumn,
    type ChartTableRow,
    type ChartTooltipEntry,
} from "./types";

const MAX_CELL_STEP = 22;
const MIN_CELL_STEP = 10;
const MARGIN_LEFT = 42;
const BLOCK_HEADER_HEIGHT = 22;
const BLOCK_GAP = 18;

const LEVEL_OPACITIES: Record<1 | 2 | 3 | 4, number> = {
    1: 0.42,
    2: 0.6,
    3: 0.8,
    4: 1,
};

export function CalendarHeatmap({
    title,
    description,
    meta,
    status = "ready",
    errorMessage,
    emptyMessage,
    onRetry,
    className,
    days,
    fromDate,
    toDate,
    colorToken = CHART_TOKENS.ink,
    formatValue = defaultFormatInteger,
    unitLabel = copy.charts.countAxis,
}: CalendarHeatmapProps) {
    const titleId = useId();
    const descId = useId();
    const { ref: chartRef, width: chartWidth } = useChartWidth();
    const [activeDateKey, setActiveDateKey] = useState<string | null>(null);

    const layout = useMemo(() => buildCalendarWeeks(days, fromDate, toDate), [days, fromDate, toDate]);
    const hasData = layout.blocks.length > 0 && layout.activeDays > 0;

    const navigableCells = useMemo<CalendarCell[]>(() => {
        const list: CalendarCell[] = [];
        for (const block of layout.blocks) {
            for (const cell of block.cells) {
                if (cell.inRange) {
                    list.push(cell);
                }
            }
        }
        return list;
    }, [layout.blocks]);

    const maxWeeks = Math.max(1, ...layout.blocks.map(block => block.weeksCount));
    const cellStep = Math.max(MIN_CELL_STEP, Math.min(MAX_CELL_STEP, (chartWidth - MARGIN_LEFT - 2) / maxWeeks));
    const svgWidth = Math.max(chartWidth, Math.ceil(MARGIN_LEFT + 2 + maxWeeks * cellStep));
    const cellSize = cellStep - 2;
    const weekdayRows = [0, 2, 4, 6];
    const blockHeight = BLOCK_HEADER_HEIGHT + 7 * cellStep;
    const svgHeight = Math.max(
        130,
        layout.blocks.length * blockHeight + Math.max(0, layout.blocks.length - 1) * BLOCK_GAP + 12,
    );

    const activeCell = useMemo(
        () => (activeDateKey ? (navigableCells.find(c => c.dateKey === activeDateKey) ?? null) : null),
        [activeDateKey, navigableCells],
    );

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (navigableCells.length === 0) {
            return;
        }
        const currentIdx = activeDateKey ? navigableCells.findIndex(c => c.dateKey === activeDateKey) : -1;
        if (event.key === "ArrowRight") {
            event.preventDefault();
            const nextIdx = currentIdx < 0 ? 0 : Math.min(navigableCells.length - 1, currentIdx + 1);
            setActiveDateKey(navigableCells[nextIdx].dateKey);
        } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            const nextIdx = currentIdx < 0 ? navigableCells.length - 1 : Math.max(0, currentIdx - 1);
            setActiveDateKey(navigableCells[nextIdx].dateKey);
        } else if (event.key === "ArrowDown") {
            event.preventDefault();
            const nextIdx = currentIdx < 0 ? 0 : Math.min(navigableCells.length - 1, currentIdx + 7);
            setActiveDateKey(navigableCells[nextIdx].dateKey);
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            const nextIdx = currentIdx < 0 ? navigableCells.length - 1 : Math.max(0, currentIdx - 7);
            setActiveDateKey(navigableCells[nextIdx].dateKey);
        } else if (event.key === "Home") {
            event.preventDefault();
            setActiveDateKey(navigableCells[0].dateKey);
        } else if (event.key === "End") {
            event.preventDefault();
            setActiveDateKey(navigableCells[navigableCells.length - 1].dateKey);
        } else if (event.key === "Escape") {
            setActiveDateKey(null);
        }
    };

    const tooltipHeading = activeCell ? formatMadridDate(`${activeCell.dateKey}T12:00:00Z`) : null;
    const tooltipEntries = useMemo<ChartTooltipEntry[]>(() => {
        if (!activeCell) {
            return [];
        }
        return [
            {
                id: "count",
                label: unitLabel,
                value: formatValue(activeCell.value),
                colorToken: activeCell.value > 0 ? colorToken : CHART_TOKENS.muted,
            },
        ];
    }, [activeCell, unitLabel, formatValue, colorToken]);

    const scaleLegend = (
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-(--color-muted)">
            <span>{copy.charts.less}</span>
            <svg width={76} height={12} viewBox="0 0 76 12" aria-hidden="true" className="shrink-0">
                <rect
                    x={1}
                    y={1}
                    width={10}
                    height={10}
                    rx={2.5}
                    fill={CHART_TOKENS.surface}
                    stroke={CHART_TOKENS.rule}
                    strokeWidth={0.75}
                />
                {([1, 2, 3, 4] as const).map((lvl, idx) => (
                    <rect
                        key={lvl}
                        x={16 + idx * 15}
                        y={1}
                        width={10}
                        height={10}
                        rx={2.5}
                        fill={colorToken}
                        fillOpacity={LEVEL_OPACITIES[lvl]}
                    />
                ))}
            </svg>
            <span>{copy.charts.more}</span>
        </div>
    );

    const summaryStrip = (
        <span>
            {copy.charts.summaries.calendarStrip(
                formatValue(layout.totalCount),
                unitLabel.toLowerCase(),
                formatValue(layout.activeDays),
            )}
        </span>
    );

    const tableColumns = useMemo<ChartTableColumn[]>(
        () => [
            { key: "date", label: copy.charts.dateAxis, align: "left" },
            { key: "value", label: unitLabel, align: "right" },
        ],
        [unitLabel],
    );

    const tableRows = useMemo<ChartTableRow[]>(
        () =>
            navigableCells
                .filter(c => c.value > 0)
                .map(c => ({
                    id: c.dateKey,
                    cells: {
                        date: formatMadridDate(`${c.dateKey}T12:00:00Z`),
                        value: formatValue(c.value),
                    },
                })),
        [navigableCells, formatValue],
    );

    const srSummary = useMemo(() => {
        if (!hasData) {
            return emptyMessage ?? copy.charts.empty;
        }
        return copy.charts.summaries.calendar(
            title,
            formatValue(layout.totalCount),
            unitLabel.toLowerCase(),
            formatValue(layout.activeDays),
            formatValue(layout.maxValue),
        );
    }, [hasData, title, layout, unitLabel, formatValue, emptyMessage]);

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
            summaryStrip={summaryStrip}
            tableColumns={tableColumns}
            tableRows={tableRows}
            srSummary={srSummary}
            hasData={hasData}
            className={className}
        >
            <ChartTooltip heading={tooltipHeading} entries={tooltipEntries} align="right" />
            <div
                ref={chartRef}
                tabIndex={0}
                role="group"
                aria-label={`${title}. ${copy.charts.keyboardHint}`}
                onKeyDown={handleKeyDown}
                onBlur={() => setActiveDateKey(null)}
                className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-accent)"
            >
                <svg
                    viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                    width={svgWidth > chartWidth ? svgWidth : undefined}
                    role="img"
                    aria-labelledby={titleId}
                    aria-describedby={descId}
                    className={`block h-auto select-none ${svgWidth > chartWidth ? "max-w-none" : "w-full"}`}
                >
                    <title id={titleId}>{title}</title>
                    <desc id={descId}>{srSummary}</desc>

                    {layout.blocks.map((block, blockIdx) => {
                        const yOffset = blockIdx * (blockHeight + BLOCK_GAP);
                        const gridY = yOffset + BLOCK_HEADER_HEIGHT;

                        return (
                            <g key={block.label} className="tabular-nums">
                                <text x={0} y={yOffset + 13} fontSize={11} fontWeight={700} fill={CHART_TOKENS.ink}>
                                    {block.label}
                                </text>

                                {block.monthMarkers
                                    .reduce<typeof block.monthMarkers>((shown, marker) => {
                                        const previous = shown[shown.length - 1];
                                        const x = MARGIN_LEFT + marker.weekIndex * cellStep;
                                        const minX = previous
                                            ? MARGIN_LEFT +
                                              previous.weekIndex * cellStep +
                                              estimateLabelWidth(previous.label) +
                                              6
                                            : estimateLabelWidth(block.label) + 8;
                                        return x >= minX ? [...shown, marker] : shown;
                                    }, [])
                                    .map(marker => (
                                        <text
                                            key={`${block.label}-${marker.monthIndex}-${marker.weekIndex}`}
                                            x={MARGIN_LEFT + marker.weekIndex * cellStep}
                                            y={yOffset + 13}
                                            fontSize={11}
                                            fontWeight={500}
                                            fill={CHART_TOKENS.muted}
                                        >
                                            {marker.label}
                                        </text>
                                    ))}

                                {weekdayRows.map(row => (
                                    <text
                                        key={`${block.label}-dow-${row}`}
                                        x={MARGIN_LEFT - 8}
                                        y={gridY + row * cellStep + cellSize / 2 + 4}
                                        textAnchor="end"
                                        fontSize={11}
                                        fontWeight={500}
                                        fill={CHART_TOKENS.muted}
                                    >
                                        {copy.charts.weekdaysShort[row]}
                                    </text>
                                ))}

                                {block.cells.map(cell => {
                                    if (!cell.inRange) {
                                        return null;
                                    }
                                    const cx = MARGIN_LEFT + cell.weekIndex * cellStep;
                                    const cy = gridY + cell.weekday * cellStep;
                                    const isActive = activeDateKey === cell.dateKey;
                                    const fill = cell.level === 0 ? CHART_TOKENS.surface : colorToken;
                                    const fillOpacity = cell.level === 0 ? 1 : LEVEL_OPACITIES[cell.level];

                                    return (
                                        <rect
                                            key={cell.dateKey}
                                            x={cx}
                                            y={cy}
                                            width={cellSize}
                                            height={cellSize}
                                            rx={cellSize / 4}
                                            fill={fill}
                                            fillOpacity={fillOpacity}
                                            stroke={
                                                isActive
                                                    ? CHART_TOKENS.ink
                                                    : cell.level === 0
                                                      ? CHART_TOKENS.rule
                                                      : undefined
                                            }
                                            strokeWidth={isActive ? 1.5 : cell.level === 0 ? 0.75 : undefined}
                                            onMouseEnter={() => setActiveDateKey(cell.dateKey)}
                                            onMouseLeave={() => setActiveDateKey(null)}
                                        />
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
