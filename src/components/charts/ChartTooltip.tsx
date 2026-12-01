import { copy } from "../../lib/copy";
import type { ChartTooltipEntry } from "./types";

export interface ChartTooltipProps {
    heading: string | null;
    entries: readonly ChartTooltipEntry[];
    align?: "left" | "right";
    verticalAlign?: "top" | "bottom";
}

export function ChartTooltip({ heading, entries, align = "right", verticalAlign = "top" }: ChartTooltipProps) {
    const isVisible = Boolean(heading && entries.length > 0);
    const horizontalClass = align === "left" ? "left-2" : "right-2";
    const verticalClass = verticalAlign === "bottom" ? "bottom-10" : "top-2";

    return (
        <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className={
                isVisible
                    ? `pointer-events-none absolute z-10 max-w-[calc(100%-1rem)] border border-(--color-rule) bg-(--color-surface) px-3 py-2 text-xs text-(--color-ink) transition-opacity duration-150 motion-reduce:transition-none sm:max-w-xs ${horizontalClass} ${verticalClass}`
                    : "sr-only"
            }
        >
            {isVisible ? (
                <>
                    <div className="mb-1.5 border-b border-(--color-rule) pb-1 text-[11px] font-semibold tracking-wide text-(--color-muted) uppercase">
                        {heading}
                    </div>
                    <dl className="flex flex-col gap-1">
                        {entries.map(entry => (
                            <div key={entry.id} className="flex items-baseline justify-between gap-4">
                                <dd className="order-1 inline-flex items-center gap-1.5 font-semibold text-(--color-ink) tabular-nums">
                                    <svg
                                        width={12}
                                        height={6}
                                        viewBox="0 0 12 6"
                                        aria-hidden="true"
                                        className="shrink-0"
                                    >
                                        <line
                                            x1={0}
                                            y1={3}
                                            x2={12}
                                            y2={3}
                                            stroke={entry.colorToken}
                                            strokeWidth={2}
                                            strokeDasharray={
                                                entry.dashed ? "3 2" : entry.dotted ? "1.5 1.5" : undefined
                                            }
                                        />
                                    </svg>
                                    <span>{entry.value}</span>
                                    {entry.isApproximation ? (
                                        <span className="font-normal text-(--color-muted)">
                                            {copy.charts.approximationSymbol}
                                        </span>
                                    ) : null}
                                </dd>
                                <dt className="order-2 truncate text-(--color-muted)">{entry.label}</dt>
                            </div>
                        ))}
                    </dl>
                </>
            ) : null}
        </div>
    );
}
