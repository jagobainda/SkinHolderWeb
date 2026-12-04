import { copy } from "../../lib/copy";
import type { ChartLegendItem } from "./types";

export interface ChartLegendProps {
    items: readonly ChartLegendItem[];
    onToggle?: (id: string) => void;
}

function LegendSwatch({ item }: { item: ChartLegendItem }) {
    if (item.variant === "line" || item.variant === "dashed" || item.variant === "dotted") {
        return (
            <svg width={16} height={10} viewBox="0 0 16 10" aria-hidden="true" className="shrink-0">
                <line
                    x1={0}
                    y1={5}
                    x2={16}
                    y2={5}
                    stroke={item.colorToken}
                    strokeWidth={2}
                    strokeDasharray={item.variant === "dashed" ? "4 3" : item.variant === "dotted" ? "2 2" : undefined}
                />
            </svg>
        );
    }

    return (
        <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
            <rect
                x={1}
                y={1}
                width={10}
                height={10}
                fill={item.colorToken}
                fillOpacity={item.variant === "area" ? 0.35 : 1}
            />
        </svg>
    );
}

export function ChartLegend({ items, onToggle }: ChartLegendProps) {
    if (items.length === 0) {
        return null;
    }

    return (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-(--color-ink)">
            {items.map(item => {
                const isInteractive = Boolean(onToggle && item.interactive);
                const content = (
                    <>
                        <LegendSwatch item={item} />
                        <span className={item.hidden ? "line-through" : undefined}>{item.label}</span>
                        {item.isApproximation ? (
                            <span className="text-(--color-muted)" title={copy.charts.approximation}>
                                {copy.charts.approximationSymbol}
                                <span className="sr-only"> ({copy.charts.approximation})</span>
                            </span>
                        ) : null}
                        {item.note ? <span className="text-(--color-muted)">· {item.note}</span> : null}
                    </>
                );

                return (
                    <li key={item.id} className="inline-flex items-center">
                        {isInteractive ? (
                            <button
                                type="button"
                                onClick={() => onToggle?.(item.id)}
                                aria-pressed={!item.hidden}
                                className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-1 py-0.5 text-left text-xs font-medium text-(--color-ink) transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-accent) motion-reduce:transition-none ${
                                    item.hidden ? "opacity-45" : "opacity-100"
                                }`}
                            >
                                {content}
                            </button>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 font-medium">{content}</span>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}
