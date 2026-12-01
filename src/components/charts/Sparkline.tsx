import { scaleLinear } from "d3-scale";
import { area as d3Area, line as d3Line } from "d3-shape";
import { useId, useMemo } from "react";
import { copy } from "../../lib/copy";
import { resolveValueFormatter } from "./formatters";
import { computeNumericDomain } from "./math";
import { CHART_TOKENS, type SparklineProps } from "./types";

interface IndexedPoint {
    index: number;
    value: number | null;
}

export function Sparkline({
    values,
    label,
    colorToken = CHART_TOKENS.accent,
    area = false,
    width = 120,
    height = 32,
    formatValue,
    valuePreset = "money",
    className,
}: SparklineProps) {
    const titleId = useId();
    const descId = useId();
    const formatter = useMemo(() => resolveValueFormatter(valuePreset, formatValue), [valuePreset, formatValue]);

    const points = useMemo<IndexedPoint[]>(
        () =>
            values.map((v, index) => ({
                index,
                value: typeof v === "number" && Number.isFinite(v) ? v : null,
            })),
        [values],
    );

    const validPoints = useMemo(() => points.filter(p => p.value !== null), [points]);
    const padX = 4;
    const padY = 4;

    const xScale = useMemo(
        () =>
            scaleLinear()
                .domain([0, Math.max(1, points.length - 1)])
                .range([padX, width - padX]),
        [points.length, width],
    );

    const yDomain = useMemo(() => computeNumericDomain(values, { paddingRatio: 0.1 }), [values]);
    const yScale = useMemo(
        () =>
            scaleLinear()
                .domain(yDomain)
                .range([height - padY, padY]),
        [yDomain, height],
    );

    const lineD = useMemo(() => {
        if (validPoints.length < 2) {
            return "";
        }
        const gen = d3Line<IndexedPoint>()
            .defined(p => p.value !== null)
            .x(p => xScale(p.index))
            .y(p => yScale(p.value as number));
        return gen(points) ?? "";
    }, [points, validPoints.length, xScale, yScale]);

    const areaD = useMemo(() => {
        if (!area || validPoints.length < 2) {
            return "";
        }
        const gen = d3Area<IndexedPoint>()
            .defined(p => p.value !== null)
            .x(p => xScale(p.index))
            .y0(height - padY)
            .y1(p => yScale(p.value as number));
        return gen(points) ?? "";
    }, [area, points, validPoints.length, xScale, yScale, height]);

    const lastPoint = validPoints.length > 0 ? validPoints[validPoints.length - 1] : null;

    const summary = useMemo(() => {
        if (validPoints.length < 2) {
            return `${label}: ${copy.charts.sparklineEmpty}`;
        }
        const first = validPoints[0].value as number;
        const last = validPoints[validPoints.length - 1].value as number;
        const min = Math.min(...validPoints.map(p => p.value as number));
        const max = Math.max(...validPoints.map(p => p.value as number));
        return copy.charts.summaries.sparkline(
            label,
            formatter(first),
            formatter(last),
            formatter(min),
            formatter(max),
        );
    }, [validPoints, label, formatter]);

    return (
        <svg
            viewBox={`0 0 ${width} ${height}`}
            width={width}
            height={height}
            role="img"
            aria-labelledby={titleId}
            aria-describedby={descId}
            className={`inline-block shrink-0 align-middle ${className ?? ""}`}
        >
            <title id={titleId}>{label}</title>
            <desc id={descId}>{summary}</desc>
            {validPoints.length < 2 ? (
                <line
                    x1={padX}
                    x2={width - padX}
                    y1={height / 2}
                    y2={height / 2}
                    stroke={CHART_TOKENS.rule}
                    strokeWidth={1}
                />
            ) : (
                <>
                    {areaD ? <path d={areaD} fill={colorToken} fillOpacity={0.12} /> : null}
                    <path d={lineD} fill="none" stroke={colorToken} strokeWidth={1.75} strokeLinejoin="miter" />
                    {lastPoint ? (
                        <circle
                            cx={xScale(lastPoint.index)}
                            cy={yScale(lastPoint.value as number)}
                            r={2.5}
                            fill={colorToken}
                        />
                    ) : null}
                </>
            )}
        </svg>
    );
}
