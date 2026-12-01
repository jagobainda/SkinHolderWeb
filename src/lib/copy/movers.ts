import { markets } from "./markets.ts";

export const movers = {
    updating: markets.updating,
    errorTitle: "No se han podido cargar los movimientos",
    empty: markets.empty,
    detailMarketLabel: "Mercado del ranking",
    limitLabel: "Items por ranking",
    limitApply: "Aplicar",
    approxReason:
        "El cambio de valor se estima con la cantidad actual de cada item; el porcentaje es la variación de su precio unitario.",
    reference: {
        number: "01",
        title: "Referencia de la comparación",
        currentLabel: "Registro actual",
        baselineLabel: "Registro base",
        periodLabel: "Periodo comparado",
        noBaselineTitle: "No hay registro base para este periodo",
        noBaselineDescription:
            "No existe ningún registro en la fecha de corte ni antes. Elige un periodo más corto para comparar.",
        noBaselineReason: "Sin registro en la fecha de corte o antes",
        requirement: "Solo entran los items en cartera con precio en ambos registros y cambio distinto de cero.",
    },
    percent: {
        number: "02",
        title: "Por variación de precio",
        chartTitle: "Subidas y bajadas por porcentaje",
        chartDescription:
            "Variación del precio unitario entre el registro base y el actual. Mayores subidas arriba y mayores bajadas abajo.",
        valueAxis: "Variación de precio",
    },
    value: {
        number: "03",
        title: "Por cambio de valor estimado",
        chartTitle: "Subidas y bajadas por cambio de valor",
        chartDescription:
            "Cambio de valor a cantidad actual entre el registro base y el actual. Mayores subidas arriba y mayores bajadas abajo.",
        valueAxis: "Cambio de valor (€)",
    },
    chartCapNote: "El gráfico muestra hasta 10 subidas y 10 bajadas; las tablas recogen el ranking completo.",
    risers: "Subidas",
    fallers: "Bajadas",
    tableCaption: (list: string, metric: string) => `${list} ${metric}`,
    captionMetric: {
        percent: "por variación de precio",
        value: "por cambio de valor estimado",
    },
    columns: {
        rank: "#",
        item: "Item",
        quantity: "Cantidad",
        percent: "Precio",
        value: "Valor",
    },
    emptyList: {
        risers: "No hay subidas en este periodo.",
        fallers: "No hay bajadas en este periodo.",
    },
    emptyChart: "No hay movimientos con precio en ambos registros para este mercado.",
    gamerpayEmpty:
        "GamerPay es un mercado histórico, cerrado en mayo de 2026: no tiene precios en ambos registros del periodo.",
    zeroBase: "Precio base cero",
} as const;
