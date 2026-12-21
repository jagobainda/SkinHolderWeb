export const DEFAULT_GRID_PAGE_SIZE = 8;

export interface PaginationSummary {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
    startIndex: number;
    endIndex: number;
    hasPrevious: boolean;
    hasNext: boolean;
    visiblePages: (number | "ellipsis")[];
}

export function computePagination(page: number, pageSize: number, totalCount: number): PaginationSummary {
    const safePage = Math.max(1, Math.floor(page));
    const safePageSize = Math.max(1, Math.floor(pageSize));
    const safeTotal = Math.max(0, Math.floor(totalCount));
    const totalPages = Math.max(1, Math.ceil(safeTotal / safePageSize));
    const startIndex = safeTotal === 0 || safePage > totalPages ? 0 : (safePage - 1) * safePageSize + 1;
    const endIndex = startIndex === 0 ? 0 : Math.min(safeTotal, safePage * safePageSize);

    const visiblePages: (number | "ellipsis")[] = [];
    if (totalPages <= 7) {
        for (let i = 1; i <= totalPages; i++) visiblePages.push(i);
    } else {
        visiblePages.push(1);
        const left = Math.max(2, safePage - 1);
        const right = Math.min(totalPages - 1, safePage + 1);
        if (left > 2) visiblePages.push("ellipsis");
        for (let i = left; i <= right; i++) visiblePages.push(i);
        if (right < totalPages - 1) visiblePages.push("ellipsis");
        visiblePages.push(totalPages);
    }

    return {
        page: safePage,
        pageSize: safePageSize,
        totalCount: safeTotal,
        totalPages,
        startIndex,
        endIndex,
        hasPrevious: safePage > 1,
        hasNext: safePage < totalPages,
        visiblePages,
    };
}

export function pageContaining(index: number, rowsPerPage: number, totalCount: number): number {
    const lastIndex = Math.max(0, totalCount - 1);
    return Math.floor(Math.min(Math.max(0, index), lastIndex) / rowsPerPage) + 1;
}

interface RowsPerPageInput {
    availableHeight: number;
    headerHeight: number;
    rowHeight: number;
    paginationHeight: number;
    totalCount: number;
    maxRows?: number;
}

export function computeRowsPerPage({
    availableHeight,
    headerHeight,
    rowHeight,
    paginationHeight,
    totalCount,
    maxRows = Infinity,
}: RowsPerPageInput): number {
    if (!(rowHeight > 0)) return DEFAULT_GRID_PAGE_SIZE;
    const rowsWithin = (height: number) =>
        Math.min(maxRows, Math.max(1, Math.floor((height - headerHeight) / (Math.floor(rowHeight) + 1))));
    const rows = rowsWithin(availableHeight);
    return rows >= totalCount ? rows : rowsWithin(availableHeight - paginationHeight);
}
