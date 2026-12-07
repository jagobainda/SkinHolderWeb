import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BarChart, CHART_TOKENS, CalendarHeatmap, LineChart, ParetoChart, WaterfallChart } from "./index";

function assertAccessibleSvg(html: string, title: string) {
    expect(html).toContain("<svg");
    expect(html).toContain('role="img"');
    expect(html).toContain(`<title`);
    expect(html).toContain(title);
    expect(html).toContain("<desc");
    expect(html).not.toContain('style="');
    expect(html).toContain("<table");
    expect(html).toContain("Ver tabla");
}

describe("SSR chart rendering", () => {
    it("renders LineChart with null gaps, dashed approximation line, and accessible table", () => {
        const html = renderToString(
            createElement(LineChart, {
                title: "Evolución de cartera",
                description: "Valor por mercado",
                series: [
                    {
                        id: "steam",
                        label: "Steam",
                        colorToken: CHART_TOKENS.steam,
                        points: [
                            { x: "2026-01-10T10:00:00+01:00", y: 13900 },
                            { x: "2026-02-10T10:00:00+01:00", y: null },
                            { x: "2026-03-10T10:00:00+01:00", y: 15200 },
                            { x: "2026-04-10T10:00:00+02:00", y: 16100 },
                        ],
                    },
                    {
                        id: "buff",
                        label: "Buff",
                        colorToken: CHART_TOKENS.buff,
                        points: [
                            { x: "2026-01-10T10:00:00+01:00", y: 10700 },
                            { x: "2026-02-10T10:00:00+01:00", y: 11200 },
                            { x: "2026-03-10T10:00:00+01:00", y: null },
                            { x: "2026-04-10T10:00:00+02:00", y: null },
                        ],
                    },
                ],
                referenceLines: [
                    {
                        value: 11500,
                        label: "Invertido",
                        colorToken: CHART_TOKENS.invested,
                        dashed: true,
                        isApproximation: true,
                    },
                ],
            }),
        );

        assertAccessibleSvg(html, "Evolución de cartera");
        expect(html).toContain("≈");
        expect(html).toContain("Aproximación");
        expect(html).toContain("var(--color-market-steam)");
        expect(html).toContain("var(--color-market-buff)");
        expect(html).toContain("var(--color-invested)");
    });

    it("renders a stepped dashed invested series with a null gap and optional approximation mark", () => {
        const makeHtml = (isApproximation: boolean) =>
            renderToString(
                createElement(LineChart, {
                    title: "Evolución con invertido escalonado",
                    series: [
                        {
                            id: "steam",
                            label: "Steam",
                            colorToken: CHART_TOKENS.steam,
                            points: [
                                { x: "2026-01-10T10:00:00+01:00", key: "1", y: 13000 },
                                { x: "2026-02-10T10:00:00+01:00", key: "2", y: 14200 },
                                { x: "2026-03-10T10:00:00+01:00", key: "3", y: 15100 },
                                { x: "2026-04-10T10:00:00+02:00", key: "4", y: 15800 },
                            ],
                        },
                        {
                            id: "invested",
                            label: "Invertido",
                            colorToken: CHART_TOKENS.invested,
                            dashed: true,
                            curve: "stepAfter",
                            isApproximation,
                            points: [
                                { x: "2026-01-10T10:00:00+01:00", key: "1", y: 11000 },
                                { x: "2026-02-10T10:00:00+01:00", key: "2", y: 11500 },
                                { x: "2026-03-10T10:00:00+01:00", key: "3", y: null },
                                { x: "2026-04-10T10:00:00+02:00", key: "4", y: 12000 },
                            ],
                        },
                    ],
                }),
            );

        const approxHtml = makeHtml(true);
        assertAccessibleSvg(approxHtml, "Evolución con invertido escalonado");
        expect(approxHtml).toContain('stroke-dasharray="6 4"');
        expect(approxHtml).toContain("var(--color-invested)");
        const dashedPathMatch = approxHtml.match(/<path d="([^"]+)"[^>]*stroke="var\(--color-invested\)"/);
        expect(dashedPathMatch).not.toBeNull();
        expect(dashedPathMatch![1]).toMatch(/^M[^,]+,([^L]+)L([^,]+),\1L\2,/);
        expect(approxHtml).toContain('fill="var(--color-invested)"');
        expect(approxHtml).toContain("11000,00 €");
        expect(approxHtml).toContain("11500,00 €");
        expect(approxHtml).toContain("12000,00 €");
        expect(approxHtml).toContain(">—<");
        expect(approxHtml).toContain("≈");

        const exactHtml = makeHtml(false);
        assertAccessibleSvg(exactHtml, "Evolución con invertido escalonado");
        expect(exactHtml).toContain('stroke-dasharray="6 4"');
        expect(exactHtml).not.toContain("≈");
    });

    it("renders a fitted LineChart without inline styles", () => {
        const props = {
            title: "Valor de cartera",
            fit: true,
            series: [
                {
                    id: "steam",
                    label: "Steam",
                    colorToken: CHART_TOKENS.steam,
                    points: [
                        { x: "2026-01-10T10:00:00+01:00", y: 1000 },
                        { x: "2026-02-10T10:00:00+01:00", y: 1200 },
                    ],
                },
            ],
        };

        const html = renderToString(createElement(LineChart, props));
        assertAccessibleSvg(html, "Valor de cartera");
        expect(html).toContain("xl:flex-col");
        expect(html).not.toContain("data-fit-plot");
    });

    it("keeps one LineChart table row per registro when two share the same instant", () => {
        const html = renderToString(
            createElement(LineChart, {
                title: "Registros simultáneos",
                series: [
                    {
                        id: "steam",
                        label: "Steam",
                        colorToken: CHART_TOKENS.steam,
                        points: [
                            { x: "2026-01-10T10:00:00+01:00", key: "7", y: 1000 },
                            { x: "2026-01-10T10:00:00+01:00", key: "8", y: 2000 },
                        ],
                    },
                ],
            }),
        );

        expect(html).toContain("1000,00 €");
        expect(html).toContain("2000,00 €");
    });

    it("renders BarChart in both vertical and horizontal signed modes", () => {
        const verticalHtml = renderToString(
            createElement(BarChart, {
                title: "Registros por mes",
                orientation: "vertical",
                valuePreset: "integer",
                data: [
                    { id: "2026-01", label: "Ene", value: 3 },
                    { id: "2026-02", label: "Feb", value: 6 },
                    { id: "2026-03", label: "Mar", value: 2 },
                ],
            }),
        );
        assertAccessibleSvg(verticalHtml, "Registros por mes");

        const horizontalHtml = renderToString(
            createElement(BarChart, {
                title: "Mayores movimientos",
                orientation: "horizontal",
                valuePreset: "signedPercent",
                data: [
                    { id: "1", label: "M4A1-S | Printstream (Factory New)", value: 12.05 },
                    { id: "2", label: "USP-S | Cortex (Field-Tested)", value: -11.22 },
                ],
            }),
        );
        assertAccessibleSvg(horizontalHtml, "Mayores movimientos");
        expect(horizontalHtml).toContain("var(--color-positive)");
        expect(horizontalHtml).toContain("var(--color-negative)");
        expect(horizontalHtml).toContain("Subida");
        expect(horizontalHtml).toContain("Bajada");
    });

    it("uses ink for a single series, the default SSR width and a custom category header", () => {
        const html = renderToString(
            createElement(BarChart, {
                title: "Registros por mes",
                categoryLabel: "Mes",
                data: [
                    { id: "2026-01", label: "Ene 26", value: 3 },
                    { id: "2026-02", label: "Feb 26", value: 6 },
                ],
            }),
        );
        expect(html).toContain('viewBox="0 0 760 ');
        expect(html).toContain('fill="var(--color-ink)"');
        expect(html).not.toContain('fill="var(--color-accent)"');
        expect(html).toContain(">Mes</th>");
        expect(html).not.toContain(">Categoría</th>");
    });

    it("renders CalendarHeatmap with Monday-first grid and Spanish months", () => {
        const html = renderToString(
            createElement(CalendarHeatmap, {
                title: "Actividad diaria",
                days: [
                    { date: "2026-01-10T00:00:00+01:00", value: 2 },
                    { date: "2026-02-14T00:00:00+01:00", value: 1 },
                    { date: "2026-03-20T00:00:00+01:00", value: 3 },
                ],
            }),
        );

        assertAccessibleSvg(html, "Actividad diaria");
        expect(html).toContain("Ene");
        expect(html).toContain("Feb");
        expect(html).toContain("Mar");
    });

    it("renders WaterfallChart with start, deltas, residual, and total", () => {
        const html = renderToString(
            createElement(WaterfallChart, {
                title: "Atribución del cambio",
                steps: [
                    { id: "start", label: "Anterior", value: 23324.79, kind: "start" },
                    { id: "karambit", label: "Karambit", value: 355.2, kind: "delta", isApproximation: true },
                    { id: "res", label: "Residuo", value: -590.46, kind: "residual", isApproximation: true },
                    { id: "end", label: "Actual", value: 23089.53, kind: "total" },
                ],
            }),
        );

        assertAccessibleSvg(html, "Atribución del cambio");
        expect(html).toContain("Residuo");
    });

    it("renders ParetoChart on a single 0-100% axis", () => {
        const html = renderToString(
            createElement(ParetoChart, {
                title: "Concentración Pareto",
                items: [
                    { id: "1", label: "Karambit", value: 6837.6 },
                    { id: "2", label: "AK-47", value: 4018.74 },
                    { id: "3", label: "M4A1-S", value: 4017.6 },
                    { id: "4", label: "Sticker", value: 2244.72 },
                ],
            }),
        );

        assertAccessibleSvg(html, "Concentración Pareto");
        expect(html).toContain("100 %");
        expect(html).toContain("80 %");
    });

    it("renders loading, empty, and error states with retry button", () => {
        const loadingHtml = renderToString(
            createElement(BarChart, {
                title: "Estado cargando",
                status: "loading",
                data: [],
            }),
        );
        expect(loadingHtml).toContain("Cargando gráfico");
        expect(loadingHtml).not.toContain('style="');

        const emptyHtml = renderToString(
            createElement(BarChart, {
                title: "Estado vacío",
                status: "empty",
                data: [],
            }),
        );
        expect(emptyHtml).toContain("Sin datos para este periodo");

        const errorHtml = renderToString(
            createElement(BarChart, {
                title: "Estado error",
                status: "error",
                data: [],
                onRetry: () => {},
            }),
        );
        expect(errorHtml).toContain("No se pudo cargar el gráfico");
        expect(errorHtml).toContain("Reintentar");
    });
});
