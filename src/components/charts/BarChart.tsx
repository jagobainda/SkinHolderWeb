import { scaleBand, scaleLinear } from "d3-scale";
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { copy } from "../../lib/copy";
import { HorizontalGrid, VerticalGrid, XAxisBottom, YAxisLeft } from "./Axes";
import { ChartFrame } from "./ChartFrame";
import { ChartTooltip } from "./ChartTooltip";
import { resolveValueFormatter } from "./formatters";
import {
    computeNumericDomain,
    estimateLabelWidth,
    fitTickLabelChars,
    LABEL_CHAR_WIDTH,
    selectTickIndices,
    truncateLabel,
} from "./math";
import { useChartWidth } from "./use-chart-width";
import {
    CHART_TOKENS,
    type BarChartProps,
    type ChartLegendItem,
    type ChartTableColumn,
    type ChartTableRow,
    type ChartTooltipEntry,
} from "./types";
const MAX_BAR_THICKNESS = 24;

export function BarChart({
    title,
    description,
    meta,
    status = "ready",
    errorMessage,
    emptyMessage,
    onRetry,
    className,
    data,
    orientation = "vertical",
    colorMode,
    colorToken = CHART_TOKENS.ink,
    positiveColorToken = CHART_TOKENS.positive,
    negativeColorToken = CHART_TOKENS.negative,
    formatValue,
    valuePreset = "number",
    valueAxisLabel,
    categoryLabel = copy.charts.categoryAxis,
    positiveLabel = copy.charts.polarityPositive,
    negativeLabel = copy.charts.polarityNegative,
    showValues = true,
    height,
}: BarChartProps) {
    const titleId = useId();
    const descId = useId();
    const { ref: chartRef, width: chartWidth } = useChartWidth();
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    const formatter = useMemo(() => resolveValueFormatter(valuePreset, formatValue), [valuePreset, formatValue]);
    const valueTicks = (ticks: number[]) =>
        valuePreset === "integer" ? ticks.filter(value => Number.isInteger(value)) : ticks;
    const hasData = data.length > 0;
    const hasNegative = useMemo(() => data.some(d => d.value < 0), [data]);
    const hasPositive = useMemo(() => data.some(d => d.value > 0), [data]);

    const resolvedColorMode = useMemo(() => {
        if (colorMode) {
            return colorMode;
        }
        if (data.some(d => Boolean(d.colorToken))) {
            return "custom";
        }
        return hasNegative ? "polarity" : "single";
    }, [colorMode, data, hasNegative]);

    const resolveBarColor = (value: number, itemToken?: string): string => {
        if (resolvedColorMode === "custom" && itemToken) {
            return itemToken;
        }
        if (resolvedColorMode === "polarity") {
            if (value > 0) {
                return positiveColorToken;
            }
            if (value < 0) {
                return negativeColorToken;
            }
            return CHART_TOKENS.neutral;
        }
        return colorToken;
    };

    const domain = useMemo(
        () =>
            computeNumericDomain(
                data.map(d => d.value),
                { includeZero: true, paddingRatio: 0.1 },
            ),
        [data],
    );

    const legendItems = useMemo<ChartLegendItem[]>(() => {
        if (resolvedColorMode === "polarity" && hasNegative && hasPositive) {
            return [
                { id: "positive", label: positiveLabel, colorToken: positiveColorToken, variant: "rect" },
                { id: "negative", label: negativeLabel, colorToken: negativeColorToken, variant: "rect" },
            ];
        }
        return [];
    }, [
        resolvedColorMode,
        hasNegative,
        hasPositive,
        positiveColorToken,
        negativeColorToken,
        positiveLabel,
        negativeLabel,
    ]);

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (data.length === 0) {
            return;
        }
        const nextKey = orientation === "horizontal" ? "ArrowDown" : "ArrowRight";
        const prevKey = orientation === "horizontal" ? "ArrowUp" : "ArrowLeft";
        if (event.key === nextKey || event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex(prev => (prev === null ? 0 : Math.min(data.length - 1, prev + 1)));
        } else if (event.key === prevKey || event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex(prev => (prev === null ? data.length - 1 : Math.max(0, prev - 1)));
        } else if (event.key === "Home") {
            event.preventDefault();
            setActiveIndex(0);
        } else if (event.key === "End") {
            event.preventDefault();
            setActiveIndex(data.length - 1);
        } else if (event.key === "Escape") {
            setActiveIndex(null);
        }
    };

    const activeDatum = activeIndex !== null ? (data[activeIndex] ?? null) : null;
    const tooltipHeading = activeDatum ? activeDatum.label : null;
    const tooltipEntries = useMemo<ChartTooltipEntry[]>(() => {
        if (!activeDatum) {
            return [];
        }
        const entries: ChartTooltipEntry[] = [
            {
                id: "val",
                label: valueAxisLabel ?? copy.charts.valueAxis,
                value: formatter(activeDatum.value),
                colorToken: resolveBarColor(activeDatum.value, activeDatum.colorToken),
            },
        ];
        if (activeDatum.secondaryValue) {
            entries.push({
                id: "secondary",
                label: copy.charts.detail,
                value: activeDatum.secondaryValue,
                colorToken: CHART_TOKENS.muted,
            });
        }
        return entries;
    }, [activeDatum, valueAxisLabel, formatter, resolvedColorMode, colorToken, positiveColorToken, negativeColorToken]);

    const tableColumns = useMemo<ChartTableColumn[]>(
        () => [
            { key: "label", label: categoryLabel, align: "left" },
            { key: "value", label: valueAxisLabel ?? copy.charts.valueAxis, align: "right" },
        ],
        [categoryLabel, valueAxisLabel],
    );

    const tableRows = useMemo<ChartTableRow[]>(
        () =>
            data.map(d => ({
                id: d.id,
                cells: {
                    label: d.label,
                    value: d.secondaryValue ? `${formatter(d.value)} (${d.secondaryValue})` : formatter(d.value),
                },
            })),
        [data, formatter],
    );

    const srSummary = useMemo(() => {
        if (!hasData) {
            return emptyMessage ?? copy.charts.empty;
        }
        const sorted = [...data].sort((a, b) => b.value - a.value);
        const top = sorted[0];
        const bottom = sorted[sorted.length - 1];
        return copy.charts.summaries.bar(
            title,
            data.length,
            `${top.label} (${formatter(top.value)})`,
            `${bottom.label} (${formatter(bottom.value)})`,
        );
    }, [hasData, data, title, formatter, emptyMessage]);

    const renderHorizontal = () => {
        const rowStep = 32;
        const marginTop = 20;
        const marginBottom = 34;
        const svgHeight = Math.max(height ?? 0, marginTop + marginBottom + data.length * rowStep, 160);

        const maxLabelChars = Math.min(30, Math.max(10, ...data.map(d => d.label.length)));
        const marginLeft = Math.max(
            96,
            Math.min(224, Math.round(chartWidth * 0.3), Math.ceil(maxLabelChars * LABEL_CHAR_WIDTH) + 16),
        );
        const labelChars = Math.max(4, Math.floor((marginLeft - 16) / LABEL_CHAR_WIDTH));
        const maxValChars = Math.max(5, ...data.map(d => formatter(d.value).length));
        const rightValReserve = showValues ? Math.min(92, Math.ceil(maxValChars * 6.8) + 14) : 16;
        const leftValReserve = showValues && hasNegative ? Math.min(72, Math.ceil(maxValChars * 6.4) + 12) : 0;

        const plotLeft = marginLeft + leftValReserve;
        const plotRight = chartWidth - rightValReserve;
        const plotTop = marginTop;
        const plotBottom = svgHeight - marginBottom;

        const xScale = scaleLinear().domain(domain).nice(5).range([plotLeft, plotRight]);
        const yScale = scaleBand<string>()
            .domain(data.map(d => d.id))
            .range([plotTop, plotBottom])
            .padding(0.28);

        const barHeight = Math.min(MAX_BAR_THICKNESS, Math.max(8, yScale.bandwidth()));
        const zeroX = xScale(0);
        const rawTicks = valueTicks(xScale.ticks(4));
        const xTicks: { key: string; value: number; x: number; label: string }[] = [];
        for (const value of rawTicks) {
            const x = xScale(value);
            const prev = xTicks[xTicks.length - 1];
            if (!prev || x - prev.x >= 72) {
                xTicks.push({
                    key: String(value),
                    value,
                    x,
                    label: formatter(value),
                });
            }
        }

        const tooltipAlign: "left" | "right" = "right";
        const tooltipVerticalAlign: "top" | "bottom" =
            activeIndex !== null && activeIndex < data.length / 2 ? "bottom" : "top";

        return (
            <>
                <ChartTooltip
                    heading={tooltipHeading}
                    entries={tooltipEntries}
                    align={tooltipAlign}
                    verticalAlign={tooltipVerticalAlign}
                />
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

                        <VerticalGrid y1={plotTop} y2={plotBottom} ticks={xTicks} />
                        <XAxisBottom
                            x1={plotLeft}
                            x2={plotRight}
                            y={plotBottom}
                            ticks={xTicks}
                            baselineStroke={CHART_TOKENS.rule}
                            baselineWidth={1}
                        />
                        <line
                            x1={zeroX}
                            x2={zeroX}
                            y1={plotTop}
                            y2={plotBottom}
                            stroke={CHART_TOKENS.ink}
                            strokeWidth={2}
                        />

                        {data.map((d, idx) => {
                            const bandY = yScale(d.id) ?? plotTop;
                            const barY = bandY + (yScale.bandwidth() - barHeight) / 2;
                            const valX = xScale(d.value);
                            const rectX = Math.min(zeroX, valX);
                            const rectW = Math.max(1, Math.abs(valX - zeroX));
                            const fill = resolveBarColor(d.value, d.colorToken);
                            const isActive = activeIndex === idx;
                            const valueTextX = d.value >= 0 ? rectX + rectW + 6 : rectX - 6;
                            const valueAnchor = d.value >= 0 ? "start" : "end";

                            return (
                                <g key={d.id} className="tabular-nums">
                                    {isActive ? (
                                        <rect
                                            x={0}
                                            y={bandY - 2}
                                            width={chartWidth}
                                            height={yScale.bandwidth() + 4}
                                            fill={CHART_TOKENS.surface}
                                            fillOpacity={0.65}
                                        />
                                    ) : null}
                                    <text
                                        x={marginLeft - 10}
                                        y={barY + barHeight / 2 + 4}
                                        textAnchor="end"
                                        fontSize={11}
                                        fontWeight={isActive ? 600 : 500}
                                        fill={isActive ? CHART_TOKENS.ink : CHART_TOKENS.muted}
                                    >
                                        {truncateLabel(d.label, labelChars)}
                                    </text>
                                    <rect
                                        x={rectX}
                                        y={barY}
                                        width={rectW}
                                        height={barHeight}
                                        fill={fill}
                                        stroke={isActive ? CHART_TOKENS.ink : undefined}
                                        strokeWidth={isActive ? 1.5 : undefined}
                                    />
                                    {showValues ? (
                                        <text
                                            x={valueTextX}
                                            y={barY + barHeight / 2 + 4}
                                            textAnchor={valueAnchor}
                                            fontSize={11}
                                            fontWeight={600}
                                            fill={CHART_TOKENS.ink}
                                        >
                                            {formatter(d.value)}
                                        </text>
                                    ) : null}
                                    <rect
                                        x={0}
                                        y={bandY - 3}
                                        width={chartWidth}
                                        height={Math.max(28, yScale.bandwidth() + 6)}
                                        fill="transparent"
                                        onMouseEnter={() => setActiveIndex(idx)}
                                        onMouseLeave={() => setActiveIndex(null)}
                                    />
                                </g>
                            );
                        })}
                    </svg>
                </div>
            </>
        );
    };

    const renderVertical = () => {
        const svgHeight = Math.max(220, height ?? 280);
        const marginTop = 24;
        const marginBottom = 36;
        const yScalePreview = scaleLinear()
            .domain(domain)
            .nice(5)
            .range([svgHeight - marginBottom, marginTop]);
        const yTickVals = valueTicks(yScalePreview.ticks(5));
        const yTickLabels = yTickVals.map(v => formatter(v));
        const maxYChars = Math.max(4, ...yTickLabels.map(l => l.length));
        const marginLeft = Math.max(54, Math.min(104, Math.ceil(maxYChars * 6.8) + 14));
        const marginRight = 16;

        const plotLeft = marginLeft;
        const plotRight = chartWidth - marginRight;
        const plotTop = marginTop;
        const plotBottom = svgHeight - marginBottom;

        const xScale = scaleBand<string>()
            .domain(data.map(d => d.id))
            .range([plotLeft, plotRight])
            .padding(0.28);

        const barWidth = Math.min(MAX_BAR_THICKNESS, Math.max(6, xScale.bandwidth()));
        const zeroY = yScalePreview(0);

        const yAxisTicks = yTickVals.map((value, idx) => ({
            value,
            y: yScalePreview(value),
            label: yTickLabels[idx],
        }));

        const maxXTicks = Math.max(2, Math.floor((plotRight - plotLeft) / 56));
        const shownIndices = selectTickIndices(data.length, maxXTicks);
        const tickPositions = shownIndices.map(i => (xScale(data[i].id) ?? plotLeft) + xScale.bandwidth() / 2);
        const tickLabelChars = fitTickLabelChars(tickPositions, plotRight - plotLeft, data.length > 10 ? 7 : 12);
        const xAxisTicks = shownIndices.map((i, idx) => ({
            key: data[i].id,
            x: tickPositions[idx],
            label: truncateLabel(data[i].label, tickLabelChars),
        }));

        const widestCap = Math.max(0, ...data.map(d => estimateLabelWidth(formatter(d.value))));
        const showInlineCaps = showValues && data.length <= 12 && xScale.step() >= widestCap + 4;
        const activeBarX = activeDatum !== null ? (xScale(activeDatum.id) ?? plotLeft) + xScale.bandwidth() / 2 : null;
        const tooltipAlign: "left" | "right" =
            activeBarX !== null && activeBarX > plotLeft + (plotRight - plotLeft) * 0.55 ? "left" : "right";

        return (
            <>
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
                        <YAxisLeft x={plotLeft - 10} ticks={yAxisTicks} axisLabel={valueAxisLabel} />
                        <XAxisBottom
                            x1={plotLeft}
                            x2={plotRight}
                            y={plotBottom}
                            ticks={xAxisTicks}
                            baselineStroke={hasNegative ? CHART_TOKENS.rule : CHART_TOKENS.ink}
                            baselineWidth={hasNegative ? 1 : 2}
                        />
                        {hasNegative ? (
                            <line
                                x1={plotLeft}
                                x2={plotRight}
                                y1={zeroY}
                                y2={zeroY}
                                stroke={CHART_TOKENS.ink}
                                strokeWidth={2}
                            />
                        ) : null}

                        {data.map((d, idx) => {
                            const bandX = xScale(d.id) ?? plotLeft;
                            const barX = bandX + (xScale.bandwidth() - barWidth) / 2;
                            const valY = yScalePreview(d.value);
                            const rectY = Math.min(zeroY, valY);
                            const rectH = d.value === 0 ? 0 : Math.max(1, Math.abs(valY - zeroY));
                            const fill = resolveBarColor(d.value, d.colorToken);
                            const isActive = activeIndex === idx;
                            const hitW = Math.max(28, xScale.bandwidth() + 4);
                            const hitX = bandX + xScale.bandwidth() / 2 - hitW / 2;

                            return (
                                <g key={d.id} className="tabular-nums">
                                    {rectH > 0 ? (
                                        <rect
                                            x={barX}
                                            y={rectY}
                                            width={barWidth}
                                            height={rectH}
                                            fill={fill}
                                            stroke={isActive ? CHART_TOKENS.ink : undefined}
                                            strokeWidth={isActive ? 1.5 : undefined}
                                        />
                                    ) : null}
                                    {showInlineCaps ? (
                                        <text
                                            x={barX + barWidth / 2}
                                            y={
                                                d.value >= 0
                                                    ? Math.max(plotTop + 10, rectY - 6)
                                                    : Math.min(plotBottom - 4, rectY + rectH + 13)
                                            }
                                            textAnchor="middle"
                                            fontSize={11}
                                            fontWeight={600}
                                            fill={CHART_TOKENS.ink}
                                        >
                                            {formatter(d.value)}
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
            </>
        );
    };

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
            {orientation === "horizontal" ? renderHorizontal() : renderVertical()}
        </ChartFrame>
    );
}
