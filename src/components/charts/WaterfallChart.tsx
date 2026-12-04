import { scaleBand, scaleLinear } from "d3-scale";
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { copy } from "../../lib/copy";
import { HorizontalGrid, XAxisBottom, YAxisLeft } from "./Axes";
import { ChartFrame } from "./ChartFrame";
import { ChartTooltip } from "./ChartTooltip";
import { defaultFormatMoney, defaultFormatSignedMoney, resolveValueFormatter } from "./formatters";
import { computeWaterfallBars, estimateLabelWidth, fitTickLabelChars, selectTickIndices, truncateLabel } from "./math";
import { useChartWidth } from "./use-chart-width";
import {
    CHART_TOKENS,
    type ChartLegendItem,
    type ChartTableColumn,
    type ChartTableRow,
    type ChartTooltipEntry,
    type WaterfallBarLayout,
    type WaterfallChartProps,
} from "./types";

const MAX_BAR_WIDTH = 24;

function resolveStepColor(bar: WaterfallBarLayout): string {
    if (bar.kind === "start" || bar.kind === "total") {
        return CHART_TOKENS.neutral;
    }
    if (bar.kind === "residual") {
        return CHART_TOKENS.invested;
    }
    return bar.value >= 0 ? CHART_TOKENS.positive : CHART_TOKENS.negative;
}

export function WaterfallChart({
    title,
    description,
    meta,
    status = "ready",
    errorMessage,
    emptyMessage,
    onRetry,
    className,
    steps,
    formatValue,
    formatSignedValue,
    valuePreset = "money",
    yAxisLabel,
    height = 300,
}: WaterfallChartProps) {
    const titleId = useId();
    const descId = useId();
    const { ref: chartRef, width: chartWidth } = useChartWidth();
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    const valueFmt = useMemo(
        () =>
            resolveValueFormatter(
                valuePreset,
                formatValue ?? (valuePreset === "money" ? defaultFormatMoney : undefined),
            ),
        [valuePreset, formatValue],
    );

    const signedFmt = useMemo(
        () => formatSignedValue ?? (valuePreset === "money" ? defaultFormatSignedMoney : valueFmt),
        [formatSignedValue, valuePreset, valueFmt],
    );

    const layout = useMemo(() => computeWaterfallBars(steps), [steps]);
    const hasData = layout.bars.length > 0;

    const svgHeight = Math.max(240, height);
    const marginTop = 28;
    const marginBottom = 46;

    const yScale = useMemo(
        () =>
            scaleLinear()
                .domain(layout.domain)
                .nice(5)
                .range([svgHeight - marginBottom, marginTop]),
        [layout.domain, svgHeight, marginBottom, marginTop],
    );

    const yTickValues = useMemo(() => yScale.ticks(5), [yScale]);
    const yTickLabels = useMemo(() => yTickValues.map(v => valueFmt(v)), [yTickValues, valueFmt]);
    const maxYChars = useMemo(() => Math.max(5, ...yTickLabels.map(l => l.length)), [yTickLabels]);
    const marginLeft = Math.max(64, Math.min(112, Math.ceil(maxYChars * 6.8) + 14));
    const marginRight = 18;

    const plotLeft = marginLeft;
    const plotRight = chartWidth - marginRight;
    const plotTop = marginTop;
    const plotBottom = svgHeight - marginBottom;

    const xScale = useMemo(
        () =>
            scaleBand<string>()
                .domain(layout.bars.map(b => b.id))
                .range([plotLeft, plotRight])
                .padding(0.28),
        [layout.bars, plotLeft, plotRight],
    );

    const barWidth = Math.min(MAX_BAR_WIDTH, Math.max(8, xScale.bandwidth()));
    const yAxisTicks = useMemo(
        () => yTickValues.map((value, idx) => ({ value, y: yScale(value), label: yTickLabels[idx] })),
        [yTickValues, yTickLabels, yScale],
    );

    const shownTickIndices = useMemo(
        () => selectTickIndices(layout.bars.length, Math.max(3, Math.floor((plotRight - plotLeft) / 68))),
        [layout.bars.length, plotRight, plotLeft],
    );

    const xAxisTicks = useMemo(() => {
        const positions = shownTickIndices.map(i => (xScale(layout.bars[i].id) ?? plotLeft) + xScale.bandwidth() / 2);
        const labelChars = fitTickLabelChars(positions, plotRight - plotLeft, 13);
        return shownTickIndices.map((i, idx) => ({
            key: layout.bars[i].id,
            x: positions[idx],
            label: truncateLabel(layout.bars[i].label, labelChars),
        }));
    }, [shownTickIndices, layout.bars, xScale, plotLeft, plotRight]);

    const hasZeroInDomain = yScale.domain()[0] <= 0 && yScale.domain()[1] >= 0;
    const zeroY = hasZeroInDomain ? yScale(0) : plotBottom;

    const legendItems = useMemo<ChartLegendItem[]>(() => {
        const items: ChartLegendItem[] = [];
        if (layout.bars.some(b => b.kind === "start" || b.kind === "total")) {
            items.push({
                id: "totals",
                label: `${copy.charts.waterfallStart} / ${copy.charts.waterfallTotal}`,
                colorToken: CHART_TOKENS.neutral,
                variant: "rect",
            });
        }
        if (layout.bars.some(b => b.kind === "delta" && b.value >= 0)) {
            items.push({
                id: "positive",
                label: copy.charts.waterfallPositive,
                colorToken: CHART_TOKENS.positive,
                variant: "rect",
            });
        }
        if (layout.bars.some(b => b.kind === "delta" && b.value < 0)) {
            items.push({
                id: "negative",
                label: copy.charts.waterfallNegative,
                colorToken: CHART_TOKENS.negative,
                variant: "rect",
            });
        }
        if (layout.bars.some(b => b.kind === "residual")) {
            items.push({
                id: "residual",
                label: copy.charts.waterfallResidual,
                colorToken: CHART_TOKENS.invested,
                variant: "rect",
                isApproximation: layout.bars.some(b => b.kind === "residual" && b.isApproximation),
            });
        }
        return items;
    }, [layout.bars]);

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (layout.bars.length === 0) {
            return;
        }
        if (event.key === "ArrowRight") {
            event.preventDefault();
            setActiveIndex(prev => (prev === null ? 0 : Math.min(layout.bars.length - 1, prev + 1)));
        } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            setActiveIndex(prev => (prev === null ? layout.bars.length - 1 : Math.max(0, prev - 1)));
        } else if (event.key === "Home") {
            event.preventDefault();
            setActiveIndex(0);
        } else if (event.key === "End") {
            event.preventDefault();
            setActiveIndex(layout.bars.length - 1);
        } else if (event.key === "Escape") {
            setActiveIndex(null);
        }
    };

    const activeBar = activeIndex !== null ? (layout.bars[activeIndex] ?? null) : null;
    const activeBarX = activeBar ? (xScale(activeBar.id) ?? plotLeft) + xScale.bandwidth() / 2 : null;
    const tooltipAlign: "left" | "right" =
        activeBarX !== null && activeBarX > plotLeft + (plotRight - plotLeft) * 0.55 ? "left" : "right";

    const tooltipHeading = activeBar ? activeBar.label : null;
    const tooltipEntries = useMemo<ChartTooltipEntry[]>(() => {
        if (!activeBar) {
            return [];
        }
        const isAnchor = activeBar.kind === "start" || activeBar.kind === "total";
        const entries: ChartTooltipEntry[] = [
            {
                id: "value",
                label: isAnchor ? copy.charts.valueAxis : copy.charts.waterfallDelta,
                value: isAnchor ? valueFmt(activeBar.value) : signedFmt(activeBar.value),
                colorToken: resolveStepColor(activeBar),
                isApproximation: activeBar.isApproximation,
            },
        ];
        if (!isAnchor) {
            entries.push({
                id: "balance",
                label: copy.charts.waterfallBalance,
                value: valueFmt(activeBar.to),
                colorToken: CHART_TOKENS.muted,
            });
        }
        return entries;
    }, [activeBar, valueFmt, signedFmt]);

    const tableColumns = useMemo<ChartTableColumn[]>(
        () => [
            { key: "label", label: copy.charts.waterfallStep, align: "left" },
            { key: "delta", label: copy.charts.waterfallDelta, align: "right" },
            { key: "balance", label: copy.charts.waterfallBalance, align: "right" },
        ],
        [],
    );

    const tableRows = useMemo<ChartTableRow[]>(
        () =>
            layout.bars.map(bar => {
                const isAnchor = bar.kind === "start" || bar.kind === "total";
                return {
                    id: bar.id,
                    cells: {
                        label: bar.isApproximation ? `${bar.label} ${copy.charts.approximationSymbol}` : bar.label,
                        delta: isAnchor ? copy.charts.noDataDash : signedFmt(bar.value),
                        balance: valueFmt(bar.to),
                    },
                };
            }),
        [layout.bars, signedFmt, valueFmt],
    );

    const srSummary = useMemo(() => {
        if (!hasData) {
            return emptyMessage ?? copy.charts.empty;
        }
        const first = layout.bars[0];
        const last = layout.bars[layout.bars.length - 1];
        return copy.charts.summaries.waterfall(
            title,
            layout.bars.length,
            `${first.label} (${valueFmt(first.to)})`,
            `${last.label} (${valueFmt(last.to)})`,
        );
    }, [hasData, layout.bars, title, valueFmt, emptyMessage]);

    const widestInlineValue = Math.max(
        0,
        ...layout.bars.map(bar =>
            estimateLabelWidth(
                bar.kind === "start" || bar.kind === "total" ? valueFmt(bar.value) : signedFmt(bar.value),
            ),
        ),
    );
    const showInlineValues = layout.bars.length <= 10 && xScale.step() >= widestInlineValue + 4;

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
                    <YAxisLeft x={plotLeft - 10} ticks={yAxisTicks} axisLabel={yAxisLabel} />
                    <XAxisBottom
                        x1={plotLeft}
                        x2={plotRight}
                        y={plotBottom}
                        ticks={xAxisTicks}
                        baselineStroke={
                            hasZeroInDomain && zeroY < plotBottom - 1 ? CHART_TOKENS.rule : CHART_TOKENS.ink
                        }
                        baselineWidth={hasZeroInDomain && zeroY < plotBottom - 1 ? 1 : 2}
                    />
                    {hasZeroInDomain && zeroY < plotBottom - 1 ? (
                        <line
                            x1={plotLeft}
                            x2={plotRight}
                            y1={zeroY}
                            y2={zeroY}
                            stroke={CHART_TOKENS.ink}
                            strokeWidth={2}
                        />
                    ) : null}

                    {layout.bars.map((bar, idx) => {
                        const next = layout.bars[idx + 1];
                        if (!next) {
                            return null;
                        }
                        const currX = (xScale(bar.id) ?? plotLeft) + (xScale.bandwidth() + barWidth) / 2;
                        const nextX = (xScale(next.id) ?? plotLeft) + (xScale.bandwidth() - barWidth) / 2;
                        const connectorY = yScale(bar.to);
                        return (
                            <line
                                key={`conn-${bar.id}`}
                                x1={currX}
                                x2={nextX}
                                y1={connectorY}
                                y2={connectorY}
                                stroke={CHART_TOKENS.rule}
                                strokeWidth={1}
                                aria-hidden="true"
                            />
                        );
                    })}

                    {layout.bars.map((bar, idx) => {
                        const bandX = xScale(bar.id) ?? plotLeft;
                        const barX = bandX + (xScale.bandwidth() - barWidth) / 2;
                        const isAnchor = bar.kind === "start" || bar.kind === "total";
                        const yTopRaw = yScale(bar.max);
                        const yBotRaw = isAnchor && layout.usesFocusedAxis ? plotBottom : yScale(bar.min);
                        const rectY = Math.min(yTopRaw, yBotRaw);
                        const rectH = Math.max(2, Math.abs(yBotRaw - yTopRaw));
                        const fill = resolveStepColor(bar);
                        const isActive = activeIndex === idx;
                        const hitW = Math.max(28, xScale.bandwidth() + 4);
                        const hitX = bandX + xScale.bandwidth() / 2 - hitW / 2;
                        const labelText = isAnchor ? valueFmt(bar.value) : signedFmt(bar.value);
                        const labelAbove = isAnchor || bar.value >= 0;
                        const labelY = labelAbove
                            ? Math.max(plotTop + 10, rectY - 6)
                            : Math.min(plotBottom - 4, rectY + rectH + 12);

                        return (
                            <g key={bar.id} className="tabular-nums">
                                <rect
                                    x={barX}
                                    y={rectY}
                                    width={barWidth}
                                    height={rectH}
                                    fill={fill}
                                    stroke={
                                        isActive
                                            ? CHART_TOKENS.ink
                                            : bar.kind === "residual"
                                              ? CHART_TOKENS.ink
                                              : undefined
                                    }
                                    strokeWidth={isActive ? 1.5 : bar.kind === "residual" ? 1 : undefined}
                                    strokeDasharray={bar.kind === "residual" && !isActive ? "3 2" : undefined}
                                />
                                {isAnchor && layout.usesFocusedAxis && rectH > 20 ? (
                                    <g aria-hidden="true">
                                        <line
                                            x1={barX - 1}
                                            y1={plotBottom - 10}
                                            x2={barX + barWidth + 1}
                                            y2={plotBottom - 16}
                                            stroke={CHART_TOKENS.paper}
                                            strokeWidth={3}
                                        />
                                        <line
                                            x1={barX - 1}
                                            y1={plotBottom - 10}
                                            x2={barX + barWidth + 1}
                                            y2={plotBottom - 16}
                                            stroke={CHART_TOKENS.ink}
                                            strokeWidth={1}
                                        />
                                    </g>
                                ) : null}
                                {showInlineValues ? (
                                    <text
                                        x={barX + barWidth / 2}
                                        y={labelY}
                                        textAnchor="middle"
                                        fontSize={11}
                                        fontWeight={600}
                                        fill={CHART_TOKENS.ink}
                                    >
                                        {labelText}
                                    </text>
                                ) : null}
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
                </svg>
            </div>
        </ChartFrame>
    );
}
