import { useId, useState, type ReactNode } from "react";
import { copy } from "../../lib/copy";
import { EmptyState } from "../ui/EmptyState";
import { ErrorState } from "../ui/ErrorState";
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
    fit?: boolean;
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
    fit = false,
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
            className={`m-0 w-full text-(--color-ink) ${fit ? "min-w-0 xl:flex xl:min-h-0 xl:flex-1 xl:flex-col" : ""} ${className ?? ""}`}
            aria-busy={effectiveStatus === "loading" ? "true" : undefined}
        >
            <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <div className="min-w-48 flex-1">
                    <figcaption className="text-sm leading-snug font-semibold tracking-tight text-(--color-ink)">
                        {title}
                    </figcaption>
                    {description ? (
                        <p className="mt-0.5 text-xs leading-normal text-(--color-muted)">{description}</p>
                    ) : null}
                </div>

                <div className="flex min-w-0 flex-wrap items-center gap-3">
                    {meta ? (
                        <span className="text-xs font-medium text-(--color-muted) tabular-nums">{meta}</span>
                    ) : null}
                    {canToggleTable ? (
                        <button
                            type="button"
                            onClick={() => setShowTable(prev => !prev)}
                            aria-pressed={showTable}
                            aria-controls={tableId}
                            className="neu-press inline-flex min-h-11 cursor-pointer items-center rounded-full border-0 px-4 py-1 text-xs font-semibold text-(--color-ink)"
                        >
                            {showTable ? copy.charts.viewChart : copy.charts.viewTable}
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
                    className="neu-inset-sm flex min-h-48 items-center justify-start rounded-row px-6 py-8 text-xs font-medium text-(--color-muted)"
                >
                    {copy.charts.loading}
                </div>
            ) : null}

            {effectiveStatus === "empty" ? (
                <div role="status">
                    <EmptyState title={emptyMessage ?? copy.charts.empty} description={null} />
                </div>
            ) : null}

            {effectiveStatus === "error" ? (
                <ErrorState
                    title={copy.charts.error}
                    description={errorMessage ?? null}
                    onRetry={onRetry}
                    retryLabel={copy.charts.retry}
                />
            ) : null}

            {effectiveStatus === "ready" || (effectiveStatus === "loading" && hasData) ? (
                <>
                    <p className="sr-only">{srSummary}</p>
                    {effectiveStatus === "loading" ? (
                        <p role="status" className="sr-only">
                            {copy.charts.loading}
                        </p>
                    ) : null}
                    <div
                        className={`${
                            showTable
                                ? "hidden"
                                : effectiveStatus === "loading"
                                  ? "pointer-events-none relative opacity-50 transition-opacity duration-150 motion-reduce:transition-none"
                                  : "relative"
                        } ${fit ? "xl:min-h-36 xl:flex-1 xl:basis-0" : ""}`}
                    >
                        {children}
                    </div>
                    <div
                        id={tableId}
                        className={
                            showTable
                                ? `block overflow-x-auto pt-1 ${fit ? "xl:min-h-36 xl:flex-1 xl:basis-0 xl:overflow-auto" : ""}`
                                : "sr-only"
                        }
                        tabIndex={showTable ? 0 : undefined}
                        role={showTable ? "region" : undefined}
                        aria-label={showTable ? title : undefined}
                    >
                        <table className="data-table text-left text-xs tabular-nums">
                            <caption className="sr-only">{title}</caption>
                            <thead>
                                <tr>
                                    {tableColumns.map(col => (
                                        <th
                                            key={col.key}
                                            scope="col"
                                            className={`px-2 py-2 ${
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
                                    <tr key={row.id}>
                                        {tableColumns.map(col => (
                                            <td
                                                key={col.key}
                                                className={`px-2 py-2 text-xs text-(--color-ink) ${
                                                    col.align === "right" ? "text-right" : "text-left"
                                                }`}
                                            >
                                                {row.cells[col.key] ?? copy.charts.noDataDash}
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
