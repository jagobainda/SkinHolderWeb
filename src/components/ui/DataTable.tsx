import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { copy } from "../../lib/copy.ts";

export interface DataTableColumn<T> {
    readonly key: string;
    readonly header: string;
    readonly mobileLabel?: string;
    readonly align?: "left" | "right";
    readonly numeric?: boolean;
    readonly emphasis?: boolean;
    readonly sortable?: boolean;
    readonly sortValue?: (row: T) => string | number | null | undefined;
    readonly render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
    columns: readonly DataTableColumn<T>[];
    rows: readonly T[];
    rowKey: (row: T, index: number) => string;
    caption?: string;
    showCaption?: boolean;
    initialSortKey?: string;
    initialSortDirection?: SortDirection;
    sortKey?: string | null;
    sortDirection?: SortDirection;
    onSortChange?: (sortKey: string, sortDirection: SortDirection) => void;
    stackedMobile?: boolean;
    stackedBreakpoint?: "md" | "xl";
    maxRows?: number;
    emptyState?: ReactNode;
    className?: string;
}

export type SortDirection = "asc" | "desc";

const STACKED_LAYOUT = {
    md: { table: "data-table max-md:data-table-stacked", scroll: "md:-mx-4 md:overflow-x-auto md:px-4" },
    xl: { table: "data-table max-xl:data-table-stacked", scroll: "xl:-mx-4 xl:overflow-x-auto xl:px-4" },
} as const;

function compareValues(
    a: string | number | null | undefined,
    b: string | number | null | undefined,
    direction: SortDirection,
): number {
    const aNull = a === null || a === undefined;
    const bNull = b === null || b === undefined;
    if (aNull && bNull) return 0;
    if (aNull) return 1;
    if (bNull) return -1;

    let result = 0;
    if (typeof a === "number" && typeof b === "number") {
        result = a - b;
    } else {
        result = String(a).localeCompare(String(b), "es", { numeric: true, sensitivity: "base" });
    }
    return direction === "asc" ? result : -result;
}

export function DataTable<T>({
    columns,
    rows,
    rowKey,
    caption,
    showCaption = false,
    initialSortKey,
    initialSortDirection = "asc",
    sortKey: controlledSortKey,
    sortDirection: controlledSortDirection,
    onSortChange,
    stackedMobile = true,
    stackedBreakpoint = "md",
    maxRows,
    emptyState,
    className = "",
}: DataTableProps<T>) {
    const [internalSortKey, setInternalSortKey] = useState<string | null>(initialSortKey ?? null);
    const [internalSortDirection, setInternalSortDirection] = useState<SortDirection>(initialSortDirection);
    const sortKey = controlledSortKey !== undefined ? controlledSortKey : internalSortKey;
    const sortDirection = controlledSortDirection ?? internalSortDirection;

    const sortedRows = useMemo(() => {
        if (!sortKey) return rows;
        const activeColumn = columns.find(col => col.key === sortKey);
        if (!activeColumn?.sortValue) return rows;
        const accessor = activeColumn.sortValue;
        return [...rows].sort((left, right) => compareValues(accessor(left), accessor(right), sortDirection));
    }, [columns, rows, sortDirection, sortKey]);

    const handleSort = (columnKey: string) => {
        const nextDirection: SortDirection = sortKey === columnKey && sortDirection === "asc" ? "desc" : "asc";
        setInternalSortKey(columnKey);
        setInternalSortDirection(nextDirection);
        onSortChange?.(columnKey, nextDirection);
    };

    if (rows.length === 0 && emptyState) {
        return <>{emptyState}</>;
    }

    const tableClass = stackedMobile ? STACKED_LAYOUT[stackedBreakpoint].table : "data-table";
    const scrollClass = stackedMobile ? STACKED_LAYOUT[stackedBreakpoint].scroll : "-mx-4 overflow-x-auto px-4";

    return (
        <div className={`${scrollClass} ${className}`.trim()}>
            <table className={tableClass}>
                {caption && (
                    <caption
                        className={showCaption ? "mb-3 text-left text-[12px] font-semibold text-muted" : "sr-only"}
                    >
                        {caption}
                    </caption>
                )}
                <thead>
                    <tr>
                        {columns.map(column => {
                            const isRight = column.align === "right" || column.numeric;
                            const isSorted = sortKey === column.key;
                            const ariaSort = column.sortable
                                ? isSorted
                                    ? sortDirection === "asc"
                                        ? "ascending"
                                        : "descending"
                                    : "none"
                                : undefined;

                            return (
                                <th
                                    key={column.key}
                                    scope="col"
                                    aria-sort={ariaSort}
                                    className={isRight ? "text-right!" : undefined}
                                >
                                    {column.sortable && column.sortValue ? (
                                        <button
                                            type="button"
                                            onClick={() => handleSort(column.key)}
                                            aria-label={`${copy.common.sortBy} ${column.header}${
                                                isSorted
                                                    ? ` (${
                                                          sortDirection === "asc"
                                                              ? copy.common.sortAscending
                                                              : copy.common.sortDescending
                                                      })`
                                                    : ""
                                            }`}
                                            className={`relative inline-flex min-h-8 items-end gap-1.5 border-0 bg-transparent p-0 text-[11px] font-bold tracking-[0.03em] uppercase transition-colors before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] hover:text-ink ${
                                                isSorted ? "text-accent" : "text-muted"
                                            } ${isRight ? "ml-auto" : ""}`.trim()}
                                        >
                                            <span>{column.header}</span>
                                            <span aria-hidden="true" className="text-[10px]">
                                                {isSorted ? (sortDirection === "asc" ? "▲" : "▼") : "⇅"}
                                            </span>
                                        </button>
                                    ) : (
                                        column.header
                                    )}
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {sortedRows.slice(0, maxRows).map((row, rowIndex) => (
                        <tr key={rowKey(row, rowIndex)}>
                            {columns.map(column => {
                                const isRight = column.align === "right" || column.numeric;
                                const cellClass = [
                                    isRight ? "text-right" : "",
                                    column.numeric ? "tnum" : "",
                                    column.emphasis
                                        ? "text-[18px] font-semibold tracking-[-0.03em] text-ink"
                                        : "text-ink-soft",
                                ]
                                    .filter(Boolean)
                                    .join(" ");

                                return (
                                    <td
                                        key={column.key}
                                        data-label={column.mobileLabel ?? column.header}
                                        data-numeric={column.numeric ? "true" : undefined}
                                        className={cellClass}
                                    >
                                        {column.render(row)}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
