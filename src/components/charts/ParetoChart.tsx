import { scaleBand, scaleLinear } from "d3-scale";
import { line as d3Line } from "d3-shape";
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { copy } from "../../lib/copy";
import { HorizontalGrid, XAxisBottom, YAxisLeft } from "./Axes";
import { ChartFrame } from "./ChartFrame";
import { ChartTooltip } from "./ChartTooltip";
import { defaultFormatMoney, defaultFormatPercent } from "./formatters";
import { computeParetoSeries, truncateLabel } from "./math";
import { useChartWidth } from "./use-chart-width";
import {
    CHART_TOKENS,
    type ChartLegendItem,
    type ChartTableColumn,
    type ChartTableRow,
    type ChartTooltipEntry,
    type ParetoChartProps,
    type ParetoComputedPoint,
} from "./types";

const MAX_BAR_WIDTH = 24;

export function ParetoChart({
    title,
    description,
    meta,
    status = "ready",
    errorMessage,
    emptyMessage,
    onRetry,
    className,
    items,
    barColorToken = CHART_TOKENS.neutral,
    lineColorToken = CHART_TOKENS.ink,
    formatValue = defaultFormatMoney,
    formatPercent = value => defaultFormatPercent(value, 1),
    thresholdPercent = 80,
    height = 290,
}: ParetoChartProps) {
    const titleId = useId();
    const descId = useId();
    const { ref: chartRef, width: chartWidth } = useChartWidth();
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    const computed = useMemo(() => computeParetoSeries(items, thresholdPercent), [items, thresholdPercent]);
    const hasData = computed.points.length > 0;
    const hasRawValues = useMemo(() => computed.points.some(p => p.value !== null), [computed.points]);

    const svgHeight = Math.max(230, height);
    const marginTop = 24;
    const marginBottom = 36;
    const marginLeft = 56;
    const marginRight = 24;

    const plotLeft = marginLeft;
    const plotRight = chartWidth - marginRight;
    const plotTop = marginTop;
    const plotBottom = svgHeight - marginBottom;

    const yScale = useMemo(() => scaleLinear().domain([0, 100]).range([plotBottom, plotTop]), [plotBottom, plotTop]);
    const yTickValues = [0, 25, 50, 75, 100];
    const yAxisTicks = yTickValues.map(value => ({
        value,
        y: yScale(value),
        label: `${value} %`,
    }));

    const xScale = useMemo(
        () =>
            scaleBand<string>()
                .domain(computed.points.map(p => p.id))
                .range([plotLeft, plotRight])
                .padding(0.28),
        [computed.points, plotLeft, plotRight],
    );

    const barWidth = Math.min(MAX_BAR_WIDTH, Math.max(4, xScale.bandwidth()));

    const lineD = useMemo(() => {
        const gen = d3Line<ParetoComputedPoint>()
            .x(p => (xScale(p.id) ?? plotLeft) + xScale.bandwidth() / 2)
            .y(p => yScale(p.cumulativePercent));
        return gen(computed.points) ?? "";
    }, [computed.points, xScale, yScale, plotLeft]);

    const xAxisTicks = useMemo(() => {
        const ticks: { key: string; x: number; label: string }[] = [];
        for (const pt of computed.points) {
            const x = (xScale(pt.id) ?? plotLeft) + xScale.bandwidth() / 2;
            const prev = ticks[ticks.length - 1];
            if (!prev || x - prev.x >= 104) {
                ticks.push({
                    key: pt.id,
                    x,
                    label: truncateLabel(pt.label, 11),
                });
            }
        }
        return ticks;
    }, [computed.points, plotLeft, xScale]);

    const thresholdPoint = computed.thresholdIndex >= 0 ? (computed.points[computed.thresholdIndex] ?? null) : null;
    const thresholdY = yScale(thresholdPercent);
    const thresholdX = thresholdPoint ? (xScale(thresholdPoint.id) ?? plotLeft) + xScale.bandwidth() / 2 : plotLeft;
    const thresholdLabelAtEnd = thresholdX > plotRight - 96;

    const legendItems = useMemo<ChartLegendItem[]>(
        () => [
            { id: "share", label: copy.charts.individualShare, colorToken: barColorToken, variant: "rect" },
            { id: "cumulative", label: copy.charts.cumulativeShare, colorToken: lineColorToken, variant: "line" },
        ],
        [barColorToken, lineColorToken],
    );

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (computed.points.length === 0) {
            return;
        }
        if (event.key === "ArrowRight") {
            event.preventDefault();
            setActiveIndex(prev => (prev === null ? 0 : Math.min(computed.points.length - 1, prev + 1)));
        } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            setActiveIndex(prev => (prev === null ? computed.points.length - 1 : Math.max(0, prev - 1)));
        } else if (event.key === "Home") {
            event.preventDefault();
            setActiveIndex(0);
        } else if (event.key === "End") {
            event.preventDefault();
            setActiveIndex(computed.points.length - 1);
        } else if (event.key === "Escape") {
            setActiveIndex(null);
        }
    };

    const activePoint = activeIndex !== null ? (computed.points[activeIndex] ?? null) : null;
    const activeX = activePoint ? (xScale(activePoint.id) ?? plotLeft) + xScale.bandwidth() / 2 : null;
    const tooltipAlign: "left" | "right" =
        activeX !== null && activeX > plotLeft + (plotRight - plotLeft) * 0.55 ? "left" : "right";

    const tooltipHeading = activePoint ? `#${activePoint.index} · ${activePoint.label}` : null;
    const tooltipEntries = useMemo<ChartTooltipEntry[]>(() => {
        if (!activePoint) {
            return [];
        }
        const entries: ChartTooltipEntry[] = [
            {
                id: "cumulative",
                label: copy.charts.cumulativeShare,
                value: formatPercent(activePoint.cumulativePercent),
                colorToken: lineColorToken,
            },
            {
                id: "share",
                label: copy.charts.individualShare,
                value: formatPercent(activePoint.sharePercent),
                colorToken: barColorToken,
            },
        ];
        if (activePoint.value !== null) {
            entries.push({
                id: "raw",
                label: copy.charts.valueAxis,
                value: formatValue(activePoint.value),
                colorToken: CHART_TOKENS.muted,
            });
        }
        return entries;
    }, [activePoint, formatPercent, formatValue, lineColorToken, barColorToken]);

    const tableColumns = useMemo<ChartTableColumn[]>(() => {
        const cols: ChartTableColumn[] = [
            { key: "rank", label: "#", align: "right" },
            { key: "label", label: copy.charts.paretoItem, align: "left" },
        ];
        if (hasRawValues) {
            cols.push({ key: "value", label: copy.charts.valueAxis, align: "right" });
        }
        cols.push(
            { key: "share", label: copy.charts.individualShare, align: "right" },
            { key: "cumulative", label: copy.charts.cumulativeShare, align: "right" },
        );
        return cols;
    }, [hasRawValues]);

    const tableRows = useMemo<ChartTableRow[]>(
        () =>
            computed.points.map(pt => ({
                id: pt.id,
                cells: {
                    rank: String(pt.index),
                    label: pt.label,
                    ...(hasRawValues
                        ? { value: pt.value !== null ? formatValue(pt.value) : copy.charts.noDataDash }
                        : {}),
                    share: formatPercent(pt.sharePercent),
                    cumulative: formatPercent(pt.cumulativePercent),
                },
            })),
        [computed.points, hasRawValues, formatValue, formatPercent],
    );

    const summaryStrip = thresholdPoint ? (
        <span>
            {copy.charts.summaries.paretoStrip(
                copy.charts.paretoThreshold,
                thresholdPoint.index,
                computed.points.length,
                formatPercent(thresholdPoint.cumulativePercent),
            )}
        </span>
    ) : null;

    const srSummary = useMemo(() => {
        if (!hasData) {
            return emptyMessage ?? copy.charts.empty;
        }
        const thresholdText = thresholdPoint
            ? copy.charts.summaries.paretoThreshold(
                  thresholdPercent,
                  thresholdPoint.index,
                  formatPercent(thresholdPoint.cumulativePercent),
              )
            : "";
        return copy.charts.summaries.pareto(title, computed.points.length, thresholdText);
    }, [hasData, title, computed.points.length, thresholdPoint, thresholdPercent, formatPercent, emptyMessage]);

    return (
        <ChartFrame
            title={title}
            description={description}
            meta={meta}
            status={status}
            errorMessage={errorMessage}
            emptyMessage={emptyMessage}
            onRetry={onRetry}
            legendItems={legendItems}
            summaryStrip={summaryStrip}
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
                onBlur={() => setActiveIndex(null)}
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

                    <HorizontalGrid x1={plotLeft} x2={plotRight} ticks={yAxisTicks} />
                    <YAxisLeft x={plotLeft - 10} ticks={yAxisTicks} />
                    <XAxisBottom x1={plotLeft} x2={plotRight} y={plotBottom} ticks={xAxisTicks} />

                    <g aria-hidden="true">
                        <line
                            x1={plotLeft}
                            x2={plotRight}
                            y1={thresholdY}
                            y2={thresholdY}
                            stroke={CHART_TOKENS.muted}
                            strokeWidth={1}
                            strokeDasharray="4 4"
                        />
                        <text
                            x={plotRight}
                            y={thresholdY - 4}
                            textAnchor="end"
                            fontSize={11}
                            fontWeight={600}
                            fill={CHART_TOKENS.muted}
                        >
                            {thresholdPercent} %
                        </text>
                    </g>

                    {computed.points.map((pt, idx) => {
                        const bandX = xScale(pt.id) ?? plotLeft;
                        const barX = bandX + (xScale.bandwidth() - barWidth) / 2;
                        const barY = yScale(pt.sharePercent);
                        const barH = Math.max(1, plotBottom - barY);
                        const isActive = activeIndex === idx;
                        const hitW = Math.max(24, xScale.bandwidth() + 2);
                        const hitX = bandX + xScale.bandwidth() / 2 - hitW / 2;

                        return (
                            <g key={pt.id}>
                                <rect
                                    x={barX}
                                    y={barY}
                                    width={barWidth}
                                    height={barH}
                                    fill={barColorToken}
                                    stroke={isActive ? CHART_TOKENS.ink : undefined}
                                    strokeWidth={isActive ? 1.5 : undefined}
                                />
                                <rect
                                    x={hitX}
                                    y={plotTop}
                                    width={hitW}
                                    height={plotBottom - plotTop}
                                    fill="transparent"
                                    onMouseEnter={() => setActiveIndex(idx)}
                                    onMouseLeave={() => setActiveIndex(null)}
                                />
                            </g>
                        );
                    })}

                    {lineD ? <path d={lineD} fill="none" stroke={lineColorToken} strokeWidth={2} /> : null}

                    {thresholdPoint ? (
                        <g aria-hidden="true" className="tabular-nums">
                            <circle
                                cx={thresholdX}
                                cy={yScale(thresholdPoint.cumulativePercent)}
                                r={4.5}
                                fill={CHART_TOKENS.accent}
                                stroke={CHART_TOKENS.paper}
                                strokeWidth={2}
                            />
                            <text
                                x={thresholdLabelAtEnd ? thresholdX - 8 : thresholdX + 8}
                                y={Math.max(plotTop + 12, yScale(thresholdPoint.cumulativePercent) - 10)}
                                textAnchor={thresholdLabelAtEnd ? "end" : "start"}
                                fontSize={11}
                                fontWeight={600}
                                fill={CHART_TOKENS.ink}
                                paintOrder="stroke"
                                stroke={CHART_TOKENS.paper}
                                strokeWidth={4}
                            >
                                #{thresholdPoint.index} · {formatPercent(thresholdPoint.cumulativePercent)}
                            </text>
                        </g>
                    ) : null}

                    {activePoint && activeX !== null ? (
                        <g aria-hidden="true">
                            <line
                                x1={activeX}
                                x2={activeX}
                                y1={plotTop}
                                y2={plotBottom}
                                stroke={CHART_TOKENS.muted}
                                strokeWidth={1}
                            />
                            <circle
                                cx={activeX}
                                cy={yScale(activePoint.cumulativePercent)}
                                r={4.5}
                                fill={lineColorToken}
                                stroke={CHART_TOKENS.paper}
                                strokeWidth={2}
                            />
                        </g>
                    ) : null}
                </svg>
            </div>
        </ChartFrame>
    );
}
