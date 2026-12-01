import { useId, useState, type ReactNode } from "react";
import { charts } from "../../lib/copy/charts";
import { ChartLegend } from "./ChartLegend";
import type { ChartLegendItem, ChartStatus, ChartTableColumn, ChartTableRow } from "./types";

export interface ChartFrameProps {
    title: string;
    description?: string;
    meta?: string;
    status?: ChartStatus;
    errorMessage?: string;
    emptyMessage?: string;
    onRetry?: () => void;
    legendItems?: readonly ChartLegendItem[];
    onToggleLegendItem?: (id: string) => void;
    scaleLegend?: ReactNode;
    summaryStrip?: ReactNode;
    tableColumns: readonly ChartTableColumn[];
    tableRows: readonly ChartTableRow[];
    srSummary: string;
    hasData: boolean;
    className?: string;
    children: ReactNode;
}

export function ChartFrame({
    title,
    description,
    meta,
    status = "ready",
    errorMessage,
    emptyMessage,
    onRetry,
    legendItems,
    onToggleLegendItem,
    scaleLegend,
    summaryStrip,
    tableColumns,
    tableRows,
    srSummary,
    hasData,
    className,
    children,
}: ChartFrameProps) {
    const [showTable, setShowTable] = useState(false);
    const tableId = useId();
    const effectiveStatus: ChartStatus = status === "ready" && !hasData ? "empty" : status;
    const canToggleTable = effectiveStatus === "ready" && tableRows.length > 0;
    const showSeriesLegend = Boolean(legendItems && legendItems.length >= 2);

    return (
        <figure
            className={`w-full border-t-2 border-(--color-ink) pt-3 text-(--color-ink) ${className ?? ""}`}
            aria-busy={effectiveStatus === "loading" ? "true" : undefined}
        >
            <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                    <figcaption className="text-sm leading-snug font-semibold tracking-tight text-(--color-ink)">
                        {title}
                    </figcaption>
                    {description ? (
                        <p className="mt-0.5 text-xs leading-normal text-(--color-muted)">{description}</p>
                    ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-3">
                    {meta ? (
                        <span className="text-xs font-medium text-(--color-muted) tabular-nums">{meta}</span>
                    ) : null}
                    {canToggleTable ? (
                        <button
                            type="button"
                            onClick={() => setShowTable(prev => !prev)}
                            aria-pressed={showTable}
                            aria-controls={tableId}
                            className="cursor-pointer border border-(--color-rule) bg-(--color-surface) px-2.5 py-1 text-xs font-semibold text-(--color-ink) transition-colors duration-150 hover:border-(--color-ink) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-accent) motion-reduce:transition-none"
                        >
                            {showTable ? charts.viewChart : charts.viewTable}
                        </button>
                    ) : null}
                </div>
            </div>

            {effectiveStatus === "ready" && (showSeriesLegend || scaleLegend || summaryStrip) ? (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    {showSeriesLegend && legendItems ? (
                        <ChartLegend items={legendItems} onToggle={onToggleLegendItem} />
                    ) : null}
                    {scaleLegend ? <div>{scaleLegend}</div> : null}
                    {summaryStrip ? (
                        <div className="text-xs text-(--color-muted) tabular-nums">{summaryStrip}</div>
                    ) : null}
                </div>
            ) : null}

            {effectiveStatus === "loading" && !hasData ? (
                <div
                    role="status"
                    className="flex min-h-48 items-center justify-center border border-(--color-rule) bg-(--color-surface) px-4 py-8 text-xs font-medium text-(--color-muted)"
                >
                    {charts.loading}
                </div>
            ) : null}

            {effectiveStatus === "empty" ? (
                <div
                    role="status"
                    className="flex min-h-40 items-center justify-center border border-(--color-rule) bg-(--color-surface) px-4 py-8 text-sm text-(--color-muted)"
                >
                    {emptyMessage ?? charts.empty}
                </div>
            ) : null}

            {effectiveStatus === "error" ? (
                <div
                    role="alert"
                    className="flex min-h-40 flex-col items-start justify-center gap-3 border border-(--color-negative) bg-(--color-surface) px-4 py-6 text-sm text-(--color-ink)"
                >
                    <p>{errorMessage ?? charts.error}</p>
                    {onRetry ? (
                        <button
                            type="button"
                            onClick={onRetry}
                            className="cursor-pointer border border-(--color-ink) bg-(--color-paper) px-3 py-1.5 text-xs font-semibold text-(--color-ink) transition-colors duration-150 hover:border-(--color-accent) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-accent) motion-reduce:transition-none"
                        >
                            {charts.retry}
                        </button>
                    ) : null}
                </div>
            ) : null}

            {effectiveStatus === "ready" || (effectiveStatus === "loading" && hasData) ? (
                <>
                    <p className="sr-only">{srSummary}</p>
                    {effectiveStatus === "loading" ? (
                        <p role="status" className="sr-only">
                            {charts.loading}
                        </p>
                    ) : null}
                    <div
                        className={
                            showTable
                                ? "hidden"
                                : effectiveStatus === "loading"
                                  ? "pointer-events-none relative opacity-50 transition-opacity duration-150 motion-reduce:transition-none"
                                  : "relative"
                        }
                    >
                        {children}
                    </div>
                    <div
                        id={tableId}
                        className={showTable ? "block overflow-x-auto border-t border-(--color-rule) pt-1" : "sr-only"}
                    >
                        <table className="w-full border-collapse text-left text-xs tabular-nums">
                            <caption className="sr-only">{title}</caption>
                            <thead>
                                <tr>
                                    {tableColumns.map(col => (
                                        <th
                                            key={col.key}
                                            scope="col"
                                            className={`border-b border-(--color-ink) px-2 py-2 text-[11px] font-semibold tracking-wider text-(--color-muted) uppercase ${
                                                col.align === "right" ? "text-right" : "text-left"
                                            }`}
                                        >
                                            {col.label}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {tableRows.map(row => (
                                    <tr key={row.id} className="border-b border-(--color-rule)">
                                        {tableColumns.map(col => (
                                            <td
                                                key={col.key}
                                                className={`px-2 py-2 text-(--color-ink) ${
                                                    col.align === "right" ? "text-right" : "text-left"
                                                }`}
                                            >
                                                {row.cells[col.key] ?? charts.noDataDash}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            ) : null}
        </figure>
    );
}
