import { describe, expect, it } from "vitest";
import { computePagination, computeRowsPerPage, DEFAULT_GRID_PAGE_SIZE, pageContaining } from "./pagination.ts";

describe("computePagination", () => {
    it("computes pagination ranges and ellipsis cleanly", () => {
        const page1 = computePagination(1, 50, 78);
        expect(page1.totalPages).toBe(2);
        expect(page1.startIndex).toBe(1);
        expect(page1.endIndex).toBe(50);
        expect(page1.hasPrevious).toBe(false);
        expect(page1.hasNext).toBe(true);
        expect(page1.visiblePages).toEqual([1, 2]);

        const page2 = computePagination(2, 50, 78);
        expect(page2.startIndex).toBe(51);
        expect(page2.endIndex).toBe(78);
        expect(page2.hasPrevious).toBe(true);
        expect(page2.hasNext).toBe(false);

        const middleMany = computePagination(5, 25, 250);
        expect(middleMany.totalPages).toBe(10);
        expect(middleMany.visiblePages).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10]);

        const empty = computePagination(1, 50, 0);
        expect(empty.startIndex).toBe(0);
        expect(empty.endIndex).toBe(0);
        expect(empty.totalPages).toBe(1);
    });

    it("keeps an out-of-range request empty", () => {
        expect(computePagination(11, 8, 78)).toMatchObject({ page: 11, startIndex: 0, endIndex: 0, hasNext: false });
    });
});

describe("computeRowsPerPage", () => {
    const layout = { availableHeight: 500, headerHeight: 52.5, rowHeight: 44.5, paginationHeight: 52, totalCount: 28 };

    it("leaves room for the pagination only when the rows do not fit", () => {
        expect(computeRowsPerPage(layout)).toBe(8);
        expect(computeRowsPerPage({ ...layout, totalCount: 9 })).toBe(9);
        expect(computeRowsPerPage({ ...layout, totalCount: 10 })).toBe(8);
    });

    it("fills the exact height without exceeding it", () => {
        const exact = layout.headerHeight + 6 * 45 + layout.paginationHeight;
        expect(computeRowsPerPage({ ...layout, availableHeight: exact })).toBe(6);
        expect(computeRowsPerPage({ ...layout, availableHeight: exact - 1 })).toBe(5);
        expect(computeRowsPerPage({ ...layout, availableHeight: exact + 44 })).toBe(6);
    });

    it("never goes below one row", () => {
        for (const availableHeight of [0, -200, 40, 104]) {
            expect(computeRowsPerPage({ ...layout, availableHeight })).toBe(1);
        }
    });

    it("still reserves space for pagination when the server caps an otherwise full page", () => {
        const large = { ...layout, availableHeight: 4600, totalCount: 101, maxRows: 100 };
        expect(computeRowsPerPage(large)).toBe(99);
        expect(computeRowsPerPage({ ...large, availableHeight: 10_000 })).toBe(100);
    });

    it("supports an empty list and falls back to the default size without a measurable row", () => {
        expect(computeRowsPerPage({ ...layout, totalCount: 0 })).toBe(9);
        for (const rowHeight of [0, -1, Number.NaN]) {
            expect(computeRowsPerPage({ ...layout, rowHeight })).toBe(DEFAULT_GRID_PAGE_SIZE);
        }
    });

    it("gives the same result when a collapsed border makes the measured row shorter", () => {
        for (let availableHeight = 200; availableHeight <= 1200; availableHeight++) {
            const input = { ...layout, availableHeight };
            expect(computeRowsPerPage({ ...input, rowHeight: 44 })).toBe(computeRowsPerPage(input));
        }
    });

    it("settles after the pagination appears or disappears", () => {
        for (let availableHeight = 0; availableHeight <= 2000; availableHeight++) {
            const measure = (paginated: boolean) =>
                computeRowsPerPage({
                    ...layout,
                    availableHeight,
                    paginationHeight: paginated ? layout.paginationHeight : 0,
                });
            const first = measure(false);
            const second = measure(first < layout.totalCount);
            expect(measure(second < layout.totalCount)).toBe(second);
        }
    });
});

describe("pageContaining", () => {
    it("keeps the first visible item on the page when the row count changes", () => {
        const firstIndex = 11;
        for (const rowsPerPage of [1, 3, 5, 7, 8, 11, 15, 28, 40]) {
            const page = pageContaining(firstIndex, rowsPerPage, 28);
            expect(firstIndex).toBeGreaterThanOrEqual((page - 1) * rowsPerPage);
            expect(firstIndex).toBeLessThan(page * rowsPerPage);
        }
    });

    it("stays in range", () => {
        expect(pageContaining(27, 15, 28)).toBe(2);
        expect(pageContaining(100, 10, 28)).toBe(3);
        expect(pageContaining(-10, 10, 28)).toBe(1);
        expect(pageContaining(0, 10, 0)).toBe(1);
        expect(pageContaining(20, 10, 0)).toBe(1);
    });
});
