import { bisector } from "d3-array";
import { scaleLinear, scaleTime } from "d3-scale";
import { area as d3Area, curveLinear, curveStepAfter, line as d3Line } from "d3-shape";
import { useCallback, useEffect, useId, useMemo, useState, type KeyboardEvent, type MouseEvent } from "react";
import { copy } from "../../lib/copy";
import { HorizontalGrid, XAxisBottom, YAxisLeft } from "./Axes";
import { ChartFrame } from "./ChartFrame";
import { ChartTooltip } from "./ChartTooltip";
import { formatMadridAxisDate, formatMadridDate, formatMadridDateTime, resolveValueFormatter } from "./formatters";
import { computeNumericDomain, computeTimeDomain } from "./math";
import { useChartWidth } from "./use-chart-width";
import {
    CHART_TOKENS,
    type ChartLegendItem,
    type ChartTableColumn,
    type ChartTableRow,
    type ChartTooltipEntry,
    type LineChartProps,
} from "./types";

interface NormalizedPoint {
    slotKey: string;
    xNum: number;
    xDate: Date | null;
    y: number | null;
    label?: string;
}

interface NormalizedSeries {
    id: string;
    label: string;
    colorToken: string;
    dashed: boolean;
    dotted: boolean;
    area: boolean;
    curve: "linear" | "stepAfter";
    isApproximation: boolean;
    note?: string;
    points: NormalizedPoint[];
}

type Slot = Pick<NormalizedPoint, "slotKey" | "xNum" | "xDate">;

function collectSlots(series: readonly NormalizedSeries[]): Slot[] {
    const slots = new Map<string, Slot>();
    for (const s of series) {
        for (const { slotKey, xNum, xDate } of s.points) {
            if (!slots.has(slotKey)) slots.set(slotKey, { slotKey, xNum, xDate });
        }
    }
    return Array.from(slots.values()).sort((a, b) => a.xNum - b.xNum);
}

function parseXValue(raw: string | number | Date, mode: "time" | "linear"): { xNum: number; xDate: Date | null } {
    if (mode === "linear") {
        const num = typeof raw === "number" ? raw : Number(raw);
        return { xNum: Number.isFinite(num) ? num : 0, xDate: null };
    }
    const date = raw instanceof Date ? raw : new Date(raw);
    return { xNum: date.getTime(), xDate: date };
}

export function LineChart({
    title,
    description,
    meta,
    status = "ready",
    errorMessage,
    emptyMessage,
    onRetry,
    className,
    series,
    referenceLines = [],
    annotations = [],
    formatX,
    formatY,
    formatTooltipX,
    valuePreset = "money",
    xAxisLabel = copy.charts.dateAxis,
    yAxisLabel,
    xMode = "time",
    includeZero = false,
    height = 300,
    fit = false,
}: LineChartProps) {
    const titleId = useId();
    const descId = useId();
    const { ref: chartRef, width: chartWidth } = useChartWidth();
    const [plot, setPlot] = useState<HTMLDivElement | null>(null);
    const [plotBoxHeight, setPlotBoxHeight] = useState(0);
    const [hiddenIds, setHiddenIds] = useState<string[]>([]);
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    const fitRef = useCallback(
        (element: HTMLDivElement | null) => {
            chartRef(element);
            setPlot(element);
        },
        [chartRef],
    );

    useEffect(() => {
        if (!plot) return;
        const measure = () => {
            if (plot.clientHeight > 0) setPlotBoxHeight(plot.clientHeight);
        };
        const observer = new ResizeObserver(measure);
        measure();
        observer.observe(plot);
        return () => observer.disconnect();
    }, [plot]);

    const yFormatter = useMemo(() => resolveValueFormatter(valuePreset, formatY), [valuePreset, formatY]);

    const normalizedSeries = useMemo<NormalizedSeries[]>(
        () =>
            series.map(s => ({
                id: s.id,
                label: s.label,
                colorToken: s.colorToken,
                dashed: Boolean(s.dashed),
                dotted: Boolean(s.dotted),
                area: Boolean(s.area),
                curve: s.curve ?? "linear",
                isApproximation: Boolean(s.isApproximation),
                note: s.note,
                points: s.points
                    .map(p => {
                        const parsed = parseXValue(p.x, xMode);
                        return {
                            slotKey: p.key ?? String(parsed.xNum),
                            xNum: parsed.xNum,
                            xDate: parsed.xDate,
                            y: typeof p.y === "number" && Number.isFinite(p.y) ? p.y : null,
                            label: p.label,
                        };
                    })
                    .filter(p => Number.isFinite(p.xNum))
                    .sort((a, b) => a.xNum - b.xNum),
            })),
        [series, xMode],
    );

    const visibleSeries = useMemo(
        () => normalizedSeries.filter(s => !hiddenIds.includes(s.id)),
        [normalizedSeries, hiddenIds],
    );

    const allFiniteValues = useMemo(() => {
        const vals: (number | null)[] = [];
        for (const s of visibleSeries) {
            for (const p of s.points) {
                vals.push(p.y);
            }
        }
        for (const ref of referenceLines) {
            vals.push(ref.value);
        }
        return vals;
    }, [visibleSeries, referenceLines]);

    const hasData = useMemo(() => normalizedSeries.some(s => s.points.some(p => p.y !== null)), [normalizedSeries]);

    const xSlots = useMemo(() => collectSlots(visibleSeries), [visibleSeries]);

    const spanDays = useMemo(() => {
        if (xMode !== "time" || xSlots.length < 2) {
            return 0;
        }
        return (xSlots[xSlots.length - 1].xNum - xSlots[0].xNum) / 86400000;
    }, [xMode, xSlots]);

    const xAxisFormatter = useMemo(
        () =>
            formatX ??
            ((val: Date | number) => (val instanceof Date ? formatMadridAxisDate(val, spanDays) : String(val))),
        [formatX, spanDays],
    );

    const tooltipXFormatter = useMemo(
        () =>
            formatTooltipX ??
            formatX ??
            ((val: Date | number) => (val instanceof Date ? formatMadridDateTime(val) : String(val))),
        [formatTooltipX, formatX],
    );

    const yDomain = useMemo(
        () => computeNumericDomain(allFiniteValues, { includeZero, paddingRatio: 0.08 }),
        [allFiniteValues, includeZero],
    );

    const svgHeight = fit ? Math.max(140, plotBoxHeight || height) : Math.max(220, height);
    const marginTop = yAxisLabel ? 26 : 16;
    const marginBottom = 34;

    const previewYScale = useMemo(
        () =>
            scaleLinear()
                .domain(yDomain)
                .nice(5)
                .range([svgHeight - marginBottom, marginTop]),
        [yDomain, svgHeight, marginBottom, marginTop],
    );

    const yTickValues = useMemo(() => previewYScale.ticks(5), [previewYScale]);
    const yTickLabels = useMemo(() => yTickValues.map(v => yFormatter(v)), [yTickValues, yFormatter]);
    const maxYTickChars = useMemo(
        () => Math.max(4, ...yTickLabels.map(lbl => lbl.length), yAxisLabel ? yAxisLabel.length : 0),
        [yTickLabels, yAxisLabel],
    );
    const marginLeft = Math.max(58, Math.min(112, Math.ceil(maxYTickChars * 6.8) + 14));

    const maxSlotXNum = xSlots.length > 0 ? xSlots[xSlots.length - 1].xNum : null;

    const endCandidates = useMemo(() => {
        if (visibleSeries.length === 0 || visibleSeries.length > 4 || maxSlotXNum === null) {
            return [];
        }
        const candidates: { id: string; colorToken: string; yValue: number; yPx: number; label: string }[] = [];
        for (const s of visibleSeries) {
            for (let i = s.points.length - 1; i >= 0; i--) {
                const pt = s.points[i];
                if (pt.y !== null) {
                    if (pt.xNum === maxSlotXNum) {
                        candidates.push({
                            id: s.id,
                            colorToken: s.colorToken,
                            yValue: pt.y,
                            yPx: previewYScale(pt.y),
                            label: yFormatter(pt.y),
                        });
                    }
                    break;
                }
            }
        }
        const sorted = [...candidates].sort((a, b) => a.yPx - b.yPx);
        for (let i = 1; i < sorted.length; i++) {
            if (sorted[i].yPx - sorted[i - 1].yPx < 16) {
                return [];
            }
        }
        return candidates;
    }, [visibleSeries, previewYScale, yFormatter, maxSlotXNum]);

    const showEndLabels = chartWidth >= 480 && endCandidates.length > 0;
    const marginRight = showEndLabels ? 84 : 20;
    const plotLeft = marginLeft;
    const plotRight = chartWidth - marginRight;
    const plotTop = marginTop;
    const plotBottom = svgHeight - marginBottom;
    const plotWidth = Math.max(100, plotRight - plotLeft);
    const plotHeight = Math.max(80, plotBottom - plotTop);

    const xScaleTime = useMemo(() => {
        const dates = xSlots.map(s => s.xDate ?? new Date(s.xNum));
        const [d0, d1] = computeTimeDomain(dates);
        return scaleTime().domain([d0, d1]).range([plotLeft, plotRight]);
    }, [xSlots, plotLeft, plotRight]);

    const xScaleLinear = useMemo(() => {
        const nums = xSlots.map(s => s.xNum);
        const [n0, n1] = computeNumericDomain(nums, { paddingRatio: 0 });
        return scaleLinear().domain([n0, n1]).range([plotLeft, plotRight]);
    }, [xSlots, plotLeft, plotRight]);

    const getXPixel = (xNum: number, xDate: Date | null): number =>
        xMode === "time" ? xScaleTime(xDate ?? new Date(xNum)) : xScaleLinear(xNum);

    const xTickCount = Math.max(2, Math.min(6, Math.floor(plotWidth / 96)));
    const xAxisTicks = useMemo(() => {
        if (xMode === "time") {
            const ticks = xScaleTime.ticks(xTickCount);
            return ticks.map(d => ({
                key: String(d.getTime()),
                x: xScaleTime(d),
                label: xAxisFormatter(d),
            }));
        }
        const ticks = xScaleLinear.ticks(xTickCount);
        return ticks.map(n => ({
            key: String(n),
            x: xScaleLinear(n),
            label: xAxisFormatter(n),
        }));
    }, [xMode, xScaleTime, xScaleLinear, xAxisFormatter, xTickCount]);

    const yAxisTicks = useMemo(
        () => yTickValues.map((value, idx) => ({ value, y: previewYScale(value), label: yTickLabels[idx] })),
        [yTickValues, yTickLabels, previewYScale],
    );

    const seriesPaths = useMemo(() => {
        const lineGen = d3Line<NormalizedPoint>()
            .defined(p => p.y !== null)
            .x(p => getXPixel(p.xNum, p.xDate))
            .y(p => previewYScale(p.y as number));

        const areaGen = d3Area<NormalizedPoint>()
            .defined(p => p.y !== null)
            .x(p => getXPixel(p.xNum, p.xDate))
            .y0(plotBottom)
            .y1(p => previewYScale(p.y as number));

        return visibleSeries.map(s => {
            const curve = s.curve === "stepAfter" ? curveStepAfter : curveLinear;
            lineGen.curve(curve);
            areaGen.curve(curve);
            const isolatedPoints: { x: number; y: number }[] = [];
            for (let i = 0; i < s.points.length; i++) {
                const curr = s.points[i];
                if (curr.y === null) {
                    continue;
                }
                const prevNull = i === 0 || s.points[i - 1].y === null;
                const nextNull = i === s.points.length - 1 || s.points[i + 1].y === null;
                if (prevNull && nextNull) {
                    isolatedPoints.push({ x: getXPixel(curr.xNum, curr.xDate), y: previewYScale(curr.y) });
                }
            }
            let lastValid: { x: number; y: number; value: number } | null = null;
            for (let i = s.points.length - 1; i >= 0; i--) {
                const pt = s.points[i];
                if (pt.y !== null) {
                    lastValid = { x: getXPixel(pt.xNum, pt.xDate), y: previewYScale(pt.y), value: pt.y };
                    break;
                }
            }
            return {
                series: s,
                lineD: lineGen(s.points) ?? "",
                areaD: s.area ? (areaGen(s.points) ?? "") : "",
                isolatedPoints,
                lastValid,
            };
        });
    }, [visibleSeries, xMode, xScaleTime, xScaleLinear, previewYScale, plotBottom]);

    const legendItems = useMemo<ChartLegendItem[]>(() => {
        const canToggle = normalizedSeries.length >= 2;
        const items: ChartLegendItem[] = normalizedSeries.map(s => ({
            id: s.id,
            label: s.label,
            colorToken: s.colorToken,
            variant: s.dashed ? "dashed" : s.dotted ? "dotted" : s.area ? "area" : "line",
            isApproximation: s.isApproximation,
            note: s.note,
            interactive: canToggle,
            hidden: hiddenIds.includes(s.id),
        }));
        for (const ref of referenceLines) {
            items.push({
                id: ref.id ?? `ref-${ref.label}`,
                label: ref.label,
                colorToken: ref.colorToken ?? CHART_TOKENS.invested,
                variant: ref.dashed === false ? "line" : "dashed",
                isApproximation: ref.isApproximation,
            });
        }
        return items;
    }, [normalizedSeries, referenceLines, hiddenIds]);

    const handleToggleSeries = (id: string) => {
        setHiddenIds(prev => {
            if (prev.includes(id)) {
                return prev.filter(item => item !== id);
            }
            if (normalizedSeries.length - prev.length <= 1) {
                return prev;
            }
            return [...prev, id];
        });
    };

    const slotBisector = useMemo(() => bisector<{ xNum: number }, number>(d => d.xNum).center, []);

    const handlePointerMove = (event: MouseEvent<SVGRectElement>) => {
        if (xSlots.length === 0) {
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
        const targetXNum = xMode === "time" ? xScaleTime.invert(clampedX).getTime() : xScaleLinear.invert(clampedX);
        const idx = slotBisector(xSlots, targetXNum);
        setActiveIndex(Math.max(0, Math.min(xSlots.length - 1, idx)));
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (xSlots.length === 0) {
            return;
        }
        if (event.key === "ArrowRight") {
            event.preventDefault();
            setActiveIndex(prev => (prev === null ? 0 : Math.min(xSlots.length - 1, prev + 1)));
        } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            setActiveIndex(prev => (prev === null ? xSlots.length - 1 : Math.max(0, prev - 1)));
        } else if (event.key === "Home") {
            event.preventDefault();
            setActiveIndex(0);
        } else if (event.key === "End") {
            event.preventDefault();
            setActiveIndex(xSlots.length - 1);
        } else if (event.key === "Escape") {
            setActiveIndex(null);
        }
    };

    const visibleReferenceLines = referenceLines
        .map(ref => ({ ref, y: previewYScale(ref.value) }))
        .filter(({ y }) => y >= plotTop - 4 && y <= plotBottom + 4);

    const activeSlot = activeIndex !== null ? (xSlots[activeIndex] ?? null) : null;
    const activeXPixel = activeSlot ? getXPixel(activeSlot.xNum, activeSlot.xDate) : null;
    const tooltipAlign: "left" | "right" =
        activeXPixel !== null && activeXPixel > plotLeft + plotWidth * 0.55 ? "left" : "right";

    const tooltipHeading = useMemo(() => {
        if (!activeSlot) {
            return null;
        }
        return tooltipXFormatter(activeSlot.xDate ?? activeSlot.xNum);
    }, [activeSlot, tooltipXFormatter]);

    const tooltipEntries = useMemo<ChartTooltipEntry[]>(() => {
        if (!activeSlot) {
            return [];
        }
        const entries: ChartTooltipEntry[] = visibleSeries.map(s => {
            const pt = s.points.find(p => p.slotKey === activeSlot.slotKey);
            return {
                id: s.id,
                label: s.label,
                value: pt && pt.y !== null ? yFormatter(pt.y) : copy.charts.noValue,
                colorToken: s.colorToken,
                dashed: s.dashed,
                dotted: s.dotted,
                isApproximation: s.isApproximation,
            };
        });
        for (const ref of referenceLines) {
            entries.push({
                id: ref.id ?? `ref-${ref.label}`,
                label: ref.label,
                value: yFormatter(ref.value),
                colorToken: ref.colorToken ?? CHART_TOKENS.invested,
                dashed: ref.dashed !== false,
                isApproximation: ref.isApproximation,
            });
        }
        return entries;
    }, [activeSlot, visibleSeries, referenceLines, yFormatter]);

    const tableColumns = useMemo<ChartTableColumn[]>(() => {
        const cols: ChartTableColumn[] = [{ key: "x", label: xAxisLabel, align: "left" }];
        for (const s of normalizedSeries) {
            cols.push({
                key: s.id,
                label: s.isApproximation ? `${s.label} ${copy.charts.approximationSymbol}` : s.label,
                align: "right",
            });
        }
        for (const ref of referenceLines) {
            cols.push({
                key: ref.id ?? `ref-${ref.label}`,
                label: ref.isApproximation ? `${ref.label} ${copy.charts.approximationSymbol}` : ref.label,
                align: "right",
            });
        }
        return cols;
    }, [normalizedSeries, referenceLines, xAxisLabel]);

    const tableRows = useMemo<ChartTableRow[]>(() => {
        const sortedSlots = collectSlots(normalizedSeries);
        const seriesMaps = normalizedSeries.map(s => ({
            id: s.id,
            map: new Map(s.points.map(p => [p.slotKey, p.y])),
        }));

        return sortedSlots.map(slot => {
            const cells: Record<string, string> = {
                x: tooltipXFormatter(slot.xDate ?? slot.xNum),
            };
            for (const s of seriesMaps) {
                const val = s.map.get(slot.slotKey);
                cells[s.id] = val !== undefined && val !== null ? yFormatter(val) : copy.charts.noDataDash;
            }
            for (const ref of referenceLines) {
                cells[ref.id ?? `ref-${ref.label}`] = yFormatter(ref.value);
            }
            return { id: slot.slotKey, cells };
        });
    }, [normalizedSeries, referenceLines, tooltipXFormatter, yFormatter]);

    const srSummary = useMemo(() => {
        if (!hasData) {
            return emptyMessage ?? copy.charts.empty;
        }
        const parts = normalizedSeries.map(s => {
            const valid = s.points.filter(p => p.y !== null);
            if (valid.length === 0) {
                return `${s.label}: ${copy.charts.noValue}`;
            }
            const first = valid[0];
            const last = valid[valid.length - 1];
            return copy.charts.summaries.lineSeries(
                s.label,
                yFormatter(first.y as number),
                yFormatter(last.y as number),
            );
        });
        const rangeLabel =
            xSlots.length > 0 && xSlots[0].xDate && xSlots[xSlots.length - 1].xDate
                ? copy.charts.summaries.linePeriod(
                      formatMadridDate(xSlots[0].xDate!),
                      formatMadridDate(xSlots[xSlots.length - 1].xDate!),
                  )
                : "";
        return `${title}. ${rangeLabel}${parts.join(". ")}.`;
    }, [hasData, normalizedSeries, xSlots, yFormatter, title, emptyMessage]);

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
            onToggleLegendItem={normalizedSeries.length >= 2 ? handleToggleSeries : undefined}
            tableColumns={tableColumns}
            tableRows={tableRows}
            srSummary={srSummary}
            hasData={hasData}
            fit={fit}
            className={className}
        >
            <ChartTooltip heading={tooltipHeading} entries={tooltipEntries} align={tooltipAlign} />
            <div
                ref={fit ? fitRef : chartRef}
                tabIndex={0}
                role="group"
                aria-label={`${title}. ${copy.charts.keyboardHint}`}
                onKeyDown={handleKeyDown}
                onBlur={() => setActiveIndex(null)}
                className={`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-accent) ${fit ? "h-48 xl:h-full" : ""}`}
            >
                <svg
                    viewBox={`0 0 ${chartWidth} ${svgHeight}`}
                    role="img"
                    aria-labelledby={titleId}
                    aria-describedby={descId}
                    className={`block w-full select-none ${fit ? "h-full" : "h-auto"}`}
                >
                    <title id={titleId}>{title}</title>
                    <desc id={descId}>{srSummary}</desc>

                    <HorizontalGrid x1={plotLeft} x2={plotRight} ticks={yAxisTicks} />
                    <YAxisLeft x={plotLeft - 10} ticks={yAxisTicks} axisLabel={yAxisLabel} />
                    <XAxisBottom x1={plotLeft} x2={plotRight} y={plotBottom} ticks={xAxisTicks} />

                    {visibleReferenceLines.map(({ ref, y }) => (
                        <line
                            key={ref.id ?? ref.label}
                            aria-hidden="true"
                            x1={plotLeft}
                            x2={plotRight}
                            y1={y}
                            y2={y}
                            stroke={ref.colorToken ?? CHART_TOKENS.invested}
                            strokeWidth={1.5}
                            strokeDasharray={ref.dashed === false ? undefined : "6 4"}
                        />
                    ))}

                    {seriesPaths.map(({ series: s, areaD, lineD, isolatedPoints, lastValid }) => (
                        <g key={s.id}>
                            {areaD ? <path d={areaD} fill={s.colorToken} fillOpacity={0.1} /> : null}
                            {lineD ? (
                                <path
                                    d={lineD}
                                    fill="none"
                                    stroke={s.colorToken}
                                    strokeWidth={2}
                                    strokeDasharray={s.dashed ? "6 4" : s.dotted ? "2 3" : undefined}
                                    strokeLinejoin="miter"
                                />
                            ) : null}
                            {isolatedPoints.map((pt, idx) => (
                                <circle
                                    key={`${s.id}-iso-${idx}`}
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={4}
                                    fill={s.colorToken}
                                    stroke={CHART_TOKENS.paper}
                                    strokeWidth={2}
                                />
                            ))}
                            {showEndLabels && lastValid && endCandidates.some(c => c.id === s.id) ? (
                                <g aria-hidden="true" className="tabular-nums">
                                    <circle
                                        cx={lastValid.x}
                                        cy={lastValid.y}
                                        r={4}
                                        fill={s.colorToken}
                                        stroke={CHART_TOKENS.paper}
                                        strokeWidth={2}
                                    />
                                    <text
                                        x={plotRight + 8}
                                        y={lastValid.y + 4}
                                        textAnchor="start"
                                        fontSize={11}
                                        fontWeight={600}
                                        fill={CHART_TOKENS.ink}
                                    >
                                        {yFormatter(lastValid.value)}
                                    </text>
                                </g>
                            ) : null}
                        </g>
                    ))}

                    {!showEndLabels
                        ? visibleReferenceLines.map(({ ref, y }) => (
                              <text
                                  key={ref.id ?? ref.label}
                                  aria-hidden="true"
                                  x={plotRight}
                                  y={Math.max(plotTop + 11, y - 5)}
                                  textAnchor="end"
                                  fontSize={11}
                                  fontWeight={500}
                                  fill={CHART_TOKENS.muted}
                                  paintOrder="stroke"
                                  stroke={CHART_TOKENS.paper}
                                  strokeWidth={3}
                              >
                                  {ref.isApproximation
                                      ? `${ref.label} ${copy.charts.approximationSymbol} · ${yFormatter(ref.value)}`
                                      : `${ref.label} · ${yFormatter(ref.value)}`}
                              </text>
                          ))
                        : null}

                    {annotations.map((ann, idx) => {
                        const parsed = parseXValue(ann.x, xMode);
                        const ax = getXPixel(parsed.xNum, parsed.xDate);
                        const ay = previewYScale(ann.y);
                        const labelY = ay - 12 < plotTop + 10 ? ay + 18 : ay - 10;
                        const anchor = ax > plotRight - 60 ? "end" : ax < plotLeft + 60 ? "start" : "middle";
                        return (
                            <g key={`ann-${idx}`} aria-hidden="true">
                                <circle
                                    cx={ax}
                                    cy={ay}
                                    r={4.5}
                                    fill={ann.colorToken ?? CHART_TOKENS.accent}
                                    stroke={CHART_TOKENS.paper}
                                    strokeWidth={2}
                                />
                                <text
                                    x={ax}
                                    y={labelY}
                                    textAnchor={anchor}
                                    fontSize={11}
                                    fontWeight={600}
                                    fill={CHART_TOKENS.ink}
                                    paintOrder="stroke"
                                    stroke={CHART_TOKENS.paper}
                                    strokeWidth={4}
                                >
                                    {ann.label}
                                </text>
                            </g>
                        );
                    })}

                    {activeSlot && activeXPixel !== null ? (
                        <g aria-hidden="true">
                            <line
                                x1={activeXPixel}
                                x2={activeXPixel}
                                y1={plotTop}
                                y2={plotBottom}
                                stroke={CHART_TOKENS.muted}
                                strokeWidth={1}
                            />
                            {visibleSeries.map(s => {
                                const pt = s.points.find(p => p.slotKey === activeSlot.slotKey);
                                if (!pt || pt.y === null) {
                                    return null;
                                }
                                return (
                                    <circle
                                        key={`active-${s.id}`}
                                        cx={activeXPixel}
                                        cy={previewYScale(pt.y)}
                                        r={4.5}
                                        fill={s.colorToken}
                                        stroke={CHART_TOKENS.paper}
                                        strokeWidth={2}
                                    />
                                );
                            })}
                        </g>
                    ) : null}

                    <rect
                        x={plotLeft}
                        y={plotTop}
                        width={plotWidth}
                        height={plotHeight}
                        fill="transparent"
                        onPointerMove={handlePointerMove}
                        onPointerDown={handlePointerMove}
                        onPointerLeave={() => setActiveIndex(null)}
                    />
                </svg>
            </div>
        </ChartFrame>
    );
}
