import { useLayoutEffect, useState } from "react";
import { computeRowsPerPage, DEFAULT_GRID_PAGE_SIZE } from "../pagination.ts";

export function useGridPageSize(totalCount: number, displayedPageSize?: number, maxRows?: number) {
    const [rowsArea, setRowsArea] = useState<HTMLDivElement | null>(null);
    const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_GRID_PAGE_SIZE);
    const isPaginated = totalCount > (displayedPageSize ?? rowsPerPage);

    useLayoutEffect(() => {
        if (!rowsArea) return;
        const desktop = window.matchMedia("(min-width: 80rem)");
        const heightOf = (selector: string) => rowsArea.querySelector(selector)?.getBoundingClientRect().height ?? 0;
        const measure = () => {
            if (!desktop.matches) {
                setRowsPerPage(DEFAULT_GRID_PAGE_SIZE);
                return;
            }
            if (totalCount === 0) return;
            setRowsPerPage(
                computeRowsPerPage({
                    availableHeight: rowsArea.getBoundingClientRect().height,
                    headerHeight: heightOf("thead"),
                    rowHeight: heightOf("tbody tr"),
                    paginationHeight: heightOf("nav"),
                    totalCount,
                    maxRows,
                }),
            );
        };
        const observer = new ResizeObserver(measure);
        const table = rowsArea.querySelector("table");
        const pagination = rowsArea.querySelector("nav");
        measure();
        observer.observe(rowsArea);
        if (table) observer.observe(table);
        if (pagination) observer.observe(pagination);
        desktop.addEventListener("change", measure);
        return () => {
            observer.disconnect();
            desktop.removeEventListener("change", measure);
        };
    }, [rowsArea, totalCount, isPaginated, maxRows]);

    return { rowsPerPage, setRowsArea };
}
