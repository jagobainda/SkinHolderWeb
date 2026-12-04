import { estimateLabelWidth } from "./math";
import { CHART_TOKENS } from "./types";

export interface HorizontalGridProps {
    x1: number;
    x2: number;
    ticks: readonly { value: number; y: number }[];
}

export function HorizontalGrid({ x1, x2, ticks }: HorizontalGridProps) {
    return (
        <g aria-hidden="true">
            {ticks.map(tick => (
                <line
                    key={tick.value}
                    x1={x1}
                    x2={x2}
                    y1={tick.y}
                    y2={tick.y}
                    stroke={CHART_TOKENS.rule}
                    strokeWidth={1}
                />
            ))}
        </g>
    );
}

export interface VerticalGridProps {
    y1: number;
    y2: number;
    ticks: readonly { value: number; x: number }[];
}

export function VerticalGrid({ y1, y2, ticks }: VerticalGridProps) {
    return (
        <g aria-hidden="true">
            {ticks.map(tick => (
                <line
                    key={tick.value}
                    x1={tick.x}
                    x2={tick.x}
                    y1={y1}
                    y2={y2}
                    stroke={CHART_TOKENS.rule}
                    strokeWidth={1}
                />
            ))}
        </g>
    );
}

export interface YAxisLeftProps {
    x: number;
    ticks: readonly { value: number; y: number; label: string }[];
    axisLabel?: string;
    labelY?: number;
}

export function YAxisLeft({ x, ticks, axisLabel, labelY = 12 }: YAxisLeftProps) {
    return (
        <g aria-hidden="true" className="tabular-nums">
            {axisLabel ? (
                <text x={2} y={labelY} textAnchor="start" fontSize={11} fontWeight={600} fill={CHART_TOKENS.muted}>
                    {axisLabel}
                </text>
            ) : null}
            {ticks.map(tick => (
                <text
                    key={tick.value}
                    x={x}
                    y={tick.y + 4}
                    textAnchor="end"
                    fontSize={11}
                    fontWeight={500}
                    fill={CHART_TOKENS.muted}
                >
                    {tick.label}
                </text>
            ))}
        </g>
    );
}

export interface XAxisBottomProps {
    x1: number;
    x2: number;
    y: number;
    ticks: readonly { key: string; x: number; label: string }[];
    baselineStroke?: string;
    baselineWidth?: number;
}

export function XAxisBottom({
    x1,
    x2,
    y,
    ticks,
    baselineStroke = CHART_TOKENS.ink,
    baselineWidth = 2,
}: XAxisBottomProps) {
    const anchorAt = (x: number) => (x <= x1 + 12 ? "start" : x >= x2 - 12 ? "end" : "middle");
    const extent = (tick: XAxisBottomProps["ticks"][number]) => {
        const width = estimateLabelWidth(tick.label);
        const anchor = anchorAt(tick.x);
        const left = anchor === "start" ? tick.x : anchor === "end" ? tick.x - width : tick.x - width / 2;
        return { left, right: left + width };
    };
    const visibleTicks: XAxisBottomProps["ticks"][number][] = [];
    for (const tick of ticks) {
        const previous = visibleTicks[visibleTicks.length - 1];
        if (!previous || extent(tick).left >= extent(previous).right + 8) {
            visibleTicks.push(tick);
        }
    }

    return (
        <g aria-hidden="true" className="tabular-nums">
            <line x1={x1} x2={x2} y1={y} y2={y} stroke={baselineStroke} strokeWidth={baselineWidth} />
            {visibleTicks.map(tick => {
                const anchor = anchorAt(tick.x);
                return (
                    <text
                        key={tick.key}
                        x={tick.x}
                        y={y + 18}
                        textAnchor={anchor}
                        fontSize={11}
                        fontWeight={500}
                        fill={CHART_TOKENS.muted}
                    >
                        {tick.label}
                    </text>
                );
            })}
        </g>
    );
}
