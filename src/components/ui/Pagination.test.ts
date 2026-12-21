import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { computePagination } from "../../lib/pagination.ts";
import { Pagination } from "./Pagination.tsx";

const label = "Grid pagination";
const href = (page: number) => `/registros?page=${page}`;

describe("Pagination", () => {
    it("renders real links, an accessible current page, and inert ends in link mode", () => {
        const pagination = computePagination(1, 8, 78);
        const html = renderToStaticMarkup(createElement(Pagination, { label, pagination, href }));
        expect(html).toContain(`<nav aria-label="${label}"`);
        expect(html).toMatch(/<span class="(?:(?!text-ink)[^"])*" aria-disabled="true">Anterior<\/span>/);
        expect(html).toMatch(/aria-current="page" href="\/registros\?page=1">1<\/a>/);
        expect(html).toMatch(/text-ink[^"]*" href="\/registros\?page=2">Siguiente<\/a>/);
        expect(html).toMatch(/<li aria-hidden="true"><span[^>]*>…<\/span><\/li>/);
    });

    it("renders focusable numbered buttons and a focusable disabled end in button mode", () => {
        const pagination = computePagination(10, 8, 78);
        const html = renderToStaticMarkup(createElement(Pagination, { label, pagination, onPageChange: vi.fn() }));
        expect(html).toMatch(/<button[^>]* aria-current="page">10<\/button>/);
        expect(html).toMatch(
            /<button type="button" class="(?:(?!text-ink)[^"])*" aria-disabled="true">Siguiente<\/button>/,
        );
        expect(html).not.toContain(' disabled="');
        expect(html).not.toContain("href=");
    });

    it("omits the navigation when there is only one page", () => {
        const pagination = computePagination(1, 8, 1);
        expect(renderToStaticMarkup(createElement(Pagination, { label, pagination, href }))).toBe("");
    });
});
