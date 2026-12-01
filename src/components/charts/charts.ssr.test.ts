import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
    BarChart,
    CHART_TOKENS,
    CalendarHeatmap,
    DrawdownChart,
    LineChart,
    ParetoChart,
    PeriodHeatmap,
    Sparkline,
    WaterfallChart,
} from "./index";

function assertAccessibleSvg(html: string, title: string, expectTable = true) {
    expect(html).toContain("<svg");
    expect(html).toContain('role="img"');
    expect(html).toContain(`<title`);
    expect(html).toContain(title);
    expect(html).toContain("<desc");
    expect(html).not.toContain('style="');
    if (expectTable) {
        expect(html).toContain("<table");
        expect(html).toContain("Ver tabla");
    }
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
                        id: "gamerpay",
                        label: "GamerPay",
                        colorToken: CHART_TOKENS.gamerpay,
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
        expect(html).toContain("var(--color-invested)");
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

    it("renders DrawdownChart with worst episode and unrecovered state", () => {
        const html = renderToString(
            createElement(DrawdownChart, {
                title: "Caída desde máximo",
                points: [
                    { date: "2026-01-10T10:00:00+01:00", percent: 0, absolute: 0 },
                    { date: "2026-02-10T10:00:00+01:00", percent: -22.5, absolute: -4500 },
                    { date: "2026-03-10T10:00:00+01:00", percent: -14.2, absolute: -2840 },
                ],
                worstEpisode: {
                    peakDate: "2026-01-10T10:00:00+01:00",
                    valleyDate: "2026-02-10T10:00:00+01:00",
                    recoveryDate: null,
                    maxDropPercent: -22.5,
                    maxDropAbsolute: -4500,
                },
            }),
        );

        assertAccessibleSvg(html, "Caída desde máximo");
        expect(html).toContain("Sin recuperar");
        expect(html).toContain("−22,50 %");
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

    it("renders PeriodHeatmap with diverging cells and explicit missing dash", () => {
        const html = renderToString(
            createElement(PeriodHeatmap, {
                title: "Rentabilidad mensual",
                columns: [
                    { key: "01", label: "Ene" },
                    { key: "02", label: "Feb" },
                    { key: "03", label: "Mar" },
                ],
                rows: ["2026"],
                cells: [
                    { id: "1", periodStart: "2026-01-01", rowKey: "2026", colKey: "01", colLabel: "Ene", value: -10.7 },
                    { id: "2", periodStart: "2026-02-01", rowKey: "2026", colKey: "02", colLabel: "Feb", value: null },
                    { id: "3", periodStart: "2026-03-01", rowKey: "2026", colKey: "03", colLabel: "Mar", value: 17.0 },
                ],
            }),
        );

        assertAccessibleSvg(html, "Rentabilidad mensual");
        expect(html).toContain("—");
        expect(html).toContain("+17,0%");
        expect(html).toContain("−10,7%");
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

    it("renders Sparkline with accessible title and description", () => {
        const html = renderToString(
            createElement(Sparkline, {
                label: "Tendencia Steam 30 días",
                values: [21500, 21900, null, 22400, 23089.53],
            }),
        );

        assertAccessibleSvg(html, "Tendencia Steam 30 días", false);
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
