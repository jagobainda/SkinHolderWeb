import { bisector } from "d3-array";
import { scaleLinear, scaleTime } from "d3-scale";
import { area as d3Area, line as d3Line } from "d3-shape";
import { useId, useMemo, useState, type KeyboardEvent, type MouseEvent } from "react";
import { copy } from "../../lib/copy";
import { HorizontalGrid, XAxisBottom, YAxisLeft } from "./Axes";
import { ChartFrame } from "./ChartFrame";
import { ChartTooltip } from "./ChartTooltip";
import {
    defaultFormatMoney,
    defaultFormatPercent,
    formatMadridAxisDate,
    formatMadridDate,
    formatMadridDateTime,
} from "./formatters";
import { computeNumericDomain, computeTimeDomain } from "./math";
import { useChartWidth } from "./use-chart-width";
import {
    CHART_TOKENS,
    type ChartTableColumn,
    type ChartTableRow,
    type ChartTooltipEntry,
    type DrawdownChartProps,
} from "./types";

interface NormalizedDrawdownPoint {
    date: Date;
    time: number;
    percent: number;
    absolute?: number;
}

export function DrawdownChart({
    title,
    description,
    meta,
    status = "ready",
    errorMessage,
    emptyMessage,
    onRetry,
    className,
    points,
    worstEpisode = null,
    colorToken = CHART_TOKENS.negative,
    formatX,
    formatPercent = value => defaultFormatPercent(value, 2),
    formatMoney = defaultFormatMoney,
    height = 240,
}: DrawdownChartProps) {
    const titleId = useId();
    const descId = useId();
    const { ref: chartRef, width: chartWidth } = useChartWidth();
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    const normalized = useMemo<NormalizedDrawdownPoint[]>(
        () =>
            points
                .map(p => {
                    const date = p.date instanceof Date ? p.date : new Date(p.date);
                    return {
                        date,
                        time: date.getTime(),
                        percent: Math.min(0, Number.isFinite(p.percent) ? p.percent : 0),
                        absolute: p.absolute,
                    };
                })
                .filter(p => !Number.isNaN(p.time))
                .sort((a, b) => a.time - b.time),
        [points],
    );

    const hasData = normalized.length > 0;
    const hasAbsolute = useMemo(() => normalized.some(p => typeof p.absolute === "number"), [normalized]);

    const spanDays = useMemo(() => {
        if (normalized.length < 2) {
            return 0;
        }
        return (normalized[normalized.length - 1].time - normalized[0].time) / 86400000;
    }, [normalized]);

    const xAxisFormatter = useMemo(
        () => formatX ?? ((d: Date) => formatMadridAxisDate(d, spanDays)),
        [formatX, spanDays],
    );

    const svgHeight = Math.max(200, height);
    const marginTop = 24;
    const marginBottom = 34;

    const yDomain = useMemo<[number, number]>(() => {
        const vals = normalized.map(p => p.percent);
        if (worstEpisode) {
            vals.push(worstEpisode.maxDropPercent);
        }
        const [minVal] = computeNumericDomain(vals, { includeZero: true, paddingRatio: 0.1 });
        return [Math.min(-1, minVal), 0];
    }, [normalized, worstEpisode]);

    const yScale = useMemo(
        () =>
            scaleLinear()
                .domain(yDomain)
                .nice(4)
                .range([svgHeight - marginBottom, marginTop]),
        [yDomain, svgHeight, marginBottom, marginTop],
    );

    const yTickValues = useMemo(() => {
        const ticks = yScale.ticks(4);
        if (!ticks.includes(0)) {
            ticks.push(0);
        }
        return ticks.filter(t => t <= 0).sort((a, b) => a - b);
    }, [yScale]);

    const yTickLabels = useMemo(() => yTickValues.map(v => formatPercent(v)), [yTickValues, formatPercent]);
    const maxYChars = useMemo(() => Math.max(5, ...yTickLabels.map(l => l.length)), [yTickLabels]);
    const marginLeft = Math.max(60, Math.min(96, Math.ceil(maxYChars * 7) + 12));
    const marginRight = 20;

    const plotLeft = marginLeft;
    const plotRight = chartWidth - marginRight;
    const plotTop = marginTop;
    const plotBottom = svgHeight - marginBottom;
    const plotWidth = Math.max(100, plotRight - plotLeft);
    const plotHeight = Math.max(80, plotBottom - plotTop);

    const xScale = useMemo(() => {
        const [d0, d1] = computeTimeDomain(normalized.map(p => p.date));
        return scaleTime().domain([d0, d1]).range([plotLeft, plotRight]);
    }, [normalized, plotLeft, plotRight]);

    const zeroY = yScale(0);

    const areaD = useMemo(() => {
        const gen = d3Area<NormalizedDrawdownPoint>()
            .x(p => xScale(p.date))
            .y0(zeroY)
            .y1(p => yScale(p.percent));
        return gen(normalized) ?? "";
    }, [normalized, xScale, yScale, zeroY]);

    const lineD = useMemo(() => {
        const gen = d3Line<NormalizedDrawdownPoint>()
            .x(p => xScale(p.date))
            .y(p => yScale(p.percent));
        return gen(normalized) ?? "";
    }, [normalized, xScale, yScale]);

    const xTickCount = Math.max(2, Math.min(6, Math.floor(plotWidth / 96)));
    const xAxisTicks = useMemo(
        () =>
            xScale.ticks(xTickCount).map(d => ({
                key: String(d.getTime()),
                x: xScale(d),
                label: xAxisFormatter(d),
            })),
        [xScale, xAxisFormatter, xTickCount],
    );

    const yAxisTicks = useMemo(
        () => yTickValues.map((value, idx) => ({ value, y: yScale(value), label: yTickLabels[idx] })),
        [yTickValues, yTickLabels, yScale],
    );

    const episodeGeometry = useMemo(() => {
        if (!worstEpisode || normalized.length === 0) {
            return null;
        }
        const peakDate =
            worstEpisode.peakDate instanceof Date ? worstEpisode.peakDate : new Date(worstEpisode.peakDate);
        const valleyDate =
            worstEpisode.valleyDate instanceof Date ? worstEpisode.valleyDate : new Date(worstEpisode.valleyDate);
        const recoveryDate =
            worstEpisode.recoveryDate === null
                ? null
                : worstEpisode.recoveryDate instanceof Date
                  ? worstEpisode.recoveryDate
                  : new Date(worstEpisode.recoveryDate);

        if (Number.isNaN(peakDate.getTime()) || Number.isNaN(valleyDate.getTime())) {
            return null;
        }

        const peakX = Math.max(plotLeft, Math.min(plotRight, xScale(peakDate)));
        const valleyX = Math.max(plotLeft, Math.min(plotRight, xScale(valleyDate)));
        const valleyY = yScale(Math.min(0, worstEpisode.maxDropPercent));
        const endX =
            recoveryDate && !Number.isNaN(recoveryDate.getTime())
                ? Math.max(plotLeft, Math.min(plotRight, xScale(recoveryDate)))
                : plotRight;

        return {
            peakDate,
            valleyDate,
            recoveryDate,
            peakX,
            valleyX,
            valleyY,
            endX,
            dropLabel: formatPercent(worstEpisode.maxDropPercent),
        };
    }, [worstEpisode, normalized.length, plotLeft, plotRight, xScale, yScale, formatPercent]);

    const pointBisector = useMemo(() => bisector<NormalizedDrawdownPoint, number>(d => d.time).center, []);

    const handlePointerMove = (event: MouseEvent<SVGRectElement>) => {
        if (normalized.length === 0) {
            return;
        }
        const svg = event.currentTarget.ownerSVGElement;
        if (!svg) {
            return;
        }
        const rect = svg.getBoundingClientRect();
        if (rect.width <= 0) {
            return;
        }
        const relX = ((event.clientX - rect.left) / rect.width) * chartWidth;
        const clampedX = Math.max(plotLeft, Math.min(plotRight, relX));
        const targetTime = xScale.invert(clampedX).getTime();
        const idx = pointBisector(normalized, targetTime);
        setActiveIndex(Math.max(0, Math.min(normalized.length - 1, idx)));
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (normalized.length === 0) {
            return;
        }
        if (event.key === "ArrowRight") {
            event.preventDefault();
            setActiveIndex(prev => (prev === null ? 0 : Math.min(normalized.length - 1, prev + 1)));
        } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            setActiveIndex(prev => (prev === null ? normalized.length - 1 : Math.max(0, prev - 1)));
        } else if (event.key === "Home") {
            event.preventDefault();
            setActiveIndex(0);
        } else if (event.key === "End") {
            event.preventDefault();
            setActiveIndex(normalized.length - 1);
        } else if (event.key === "Escape") {
            setActiveIndex(null);
        }
    };

    const activePoint = activeIndex !== null ? (normalized[activeIndex] ?? null) : null;
    const activeX = activePoint ? xScale(activePoint.date) : null;
    const tooltipAlign: "left" | "right" = activeX !== null && activeX > plotLeft + plotWidth * 0.55 ? "left" : "right";

    const tooltipHeading = activePoint ? formatMadridDateTime(activePoint.date) : null;
    const tooltipEntries = useMemo<ChartTooltipEntry[]>(() => {
        if (!activePoint) {
            return [];
        }
        const entries: ChartTooltipEntry[] = [
            {
                id: "percent",
                label: copy.charts.drawdownPercent,
                value: formatPercent(activePoint.percent),
                colorToken,
            },
        ];
        if (typeof activePoint.absolute === "number") {
            entries.push({
                id: "absolute",
                label: copy.charts.drawdownAbsolute,
                value: formatMoney(activePoint.absolute),
                colorToken: CHART_TOKENS.muted,
            });
        }
        return entries;
    }, [activePoint, formatPercent, formatMoney, colorToken]);

    const tableColumns = useMemo<ChartTableColumn[]>(() => {
        const cols: ChartTableColumn[] = [
            { key: "date", label: copy.charts.dateAxis, align: "left" },
            { key: "percent", label: copy.charts.drawdownPercent, align: "right" },
        ];
        if (hasAbsolute) {
            cols.push({ key: "absolute", label: copy.charts.drawdownAbsolute, align: "right" });
        }
        return cols;
    }, [hasAbsolute]);

    const tableRows = useMemo<ChartTableRow[]>(
        () =>
            normalized.map((p, idx) => ({
                id: `${p.time}-${idx}`,
                cells: {
                    date: formatMadridDateTime(p.date),
                    percent: formatPercent(p.percent),
                    ...(hasAbsolute
                        ? {
                              absolute:
                                  typeof p.absolute === "number" ? formatMoney(p.absolute) : copy.charts.noDataDash,
                          }
                        : {}),
                },
            })),
        [normalized, hasAbsolute, formatPercent, formatMoney],
    );

    const summaryStrip = useMemo(() => {
        if (!episodeGeometry) {
            return null;
        }
        const recoveryText = episodeGeometry.recoveryDate
            ? `${copy.charts.recovery}: ${formatMadridDate(episodeGeometry.recoveryDate)}`
            : `${copy.charts.recovery}: ${copy.charts.unrecovered}`;
        return (
            <span>
                {copy.charts.peak}: {formatMadridDate(episodeGeometry.peakDate)} · {copy.charts.valley}:{" "}
                {formatMadridDate(episodeGeometry.valleyDate)} ({episodeGeometry.dropLabel}) · {recoveryText}
            </span>
        );
    }, [episodeGeometry]);

    const srSummary = useMemo(() => {
        if (!hasData) {
            return emptyMessage ?? copy.charts.empty;
        }
        if (episodeGeometry) {
            const recoveryText = episodeGeometry.recoveryDate
                ? copy.charts.summaries.recoveredOn(formatMadridDate(episodeGeometry.recoveryDate))
                : copy.charts.unrecovered;
            return copy.charts.summaries.drawdownEpisode(
                title,
                episodeGeometry.dropLabel,
                formatMadridDate(episodeGeometry.peakDate),
                formatMadridDate(episodeGeometry.valleyDate),
                recoveryText,
            );
        }
        const deepest = normalized.reduce((min, p) => (p.percent < min ? p.percent : min), 0);
        return copy.charts.summaries.drawdownDeepest(title, formatPercent(deepest));
    }, [hasData, episodeGeometry, normalized, title, formatPercent, emptyMessage]);

    return (
        <ChartFrame
            title={title}
            description={description}
            meta={meta}
            status={status}
            errorMessage={errorMessage}
            emptyMessage={emptyMessage}
            onRetry={onRetry}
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

                    {episodeGeometry ? (
                        <rect
                            x={episodeGeometry.peakX}
                            y={zeroY}
                            width={Math.max(2, episodeGeometry.endX - episodeGeometry.peakX)}
                            height={Math.max(0, plotBottom - zeroY)}
                            fill={colorToken}
                            fillOpacity={0.07}
                            aria-hidden="true"
                        />
                    ) : null}

                    {areaD ? <path d={areaD} fill={colorToken} fillOpacity={0.16} /> : null}
                    {lineD ? <path d={lineD} fill="none" stroke={colorToken} strokeWidth={2} /> : null}

                    <line
                        x1={plotLeft}
                        x2={plotRight}
                        y1={zeroY}
                        y2={zeroY}
                        stroke={CHART_TOKENS.ink}
                        strokeWidth={2}
                    />
                    <XAxisBottom
                        x1={plotLeft}
                        x2={plotRight}
                        y={plotBottom}
                        ticks={xAxisTicks}
                        baselineStroke={CHART_TOKENS.rule}
                        baselineWidth={1}
                    />

                    {episodeGeometry ? (
                        <g aria-hidden="true" className="tabular-nums">
                            <line
                                x1={episodeGeometry.peakX}
                                x2={episodeGeometry.peakX}
                                y1={zeroY - 5}
                                y2={zeroY + 5}
                                stroke={CHART_TOKENS.ink}
                                strokeWidth={1.5}
                            />
                            {episodeGeometry.recoveryDate ? (
                                <line
                                    x1={episodeGeometry.endX}
                                    x2={episodeGeometry.endX}
                                    y1={zeroY - 5}
                                    y2={zeroY + 5}
                                    stroke={CHART_TOKENS.positive}
                                    strokeWidth={2}
                                />
                            ) : null}
                            <circle
                                cx={episodeGeometry.valleyX}
                                cy={episodeGeometry.valleyY}
                                r={4.5}
                                fill={colorToken}
                                stroke={CHART_TOKENS.paper}
                                strokeWidth={2}
                            />
                            <text
                                x={
                                    episodeGeometry.valleyX > plotLeft + plotWidth * 0.72
                                        ? episodeGeometry.valleyX - 10
                                        : episodeGeometry.valleyX + 10
                                }
                                y={Math.min(plotBottom - 6, episodeGeometry.valleyY + 4)}
                                textAnchor={episodeGeometry.valleyX > plotLeft + plotWidth * 0.72 ? "end" : "start"}
                                fontSize={11}
                                fontWeight={600}
                                fill={CHART_TOKENS.ink}
                            >
                                {episodeGeometry.dropLabel}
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
                                cy={yScale(activePoint.percent)}
                                r={4.5}
                                fill={colorToken}
                                stroke={CHART_TOKENS.paper}
                                strokeWidth={2}
                            />
                        </g>
                    ) : null}

                    <rect
                        x={plotLeft}
                        y={plotTop}
                        width={plotWidth}
                        height={plotHeight}
                        fill="transparent"
                        onMouseMove={handlePointerMove}
                        onMouseLeave={() => setActiveIndex(null)}
                    />
                </svg>
            </div>
        </ChartFrame>
    );
}
