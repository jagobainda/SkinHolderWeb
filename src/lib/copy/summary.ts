export const summary = {
    sectionValuation: {
        number: "01",
        title: "Valoración actual",
    },
    sectionMarkets: {
        number: "02",
        title: "Mercados, extremos y drawdown",
    },
    sectionChanges: {
        number: "03",
        title: "Variación por periodo",
    },
    sectionCoverage: {
        number: "04",
        title: "Cobertura y registros del rango",
    },
    hero: {
        bestMarketLabel: "Valor en mejor mercado",
        tiedBestMarketsLabel: "Valor en mejores mercados empatados",
        selectedMarketLabel: "Valor actual en",
        bestMarketBadge: "Mejor",
        bestMarketPrefix: "Mejor mercado:",
        tiedMarketsPrefix: "Empate en cabeza:",
        noBestMarket: "Sin mercado valorado en el último registro",
        investedLabel: "Invertido actual",
        investedApproxReason:
            "Suma de cantidad por precio medio de compra de las posiciones actuales; no refleja compras ni ventas históricas.",
        profitLossLabel: "Beneficio / pérdida",
        profitLossApproxReason:
            "Compara el total guardado en el último registro con el coste actual de las posiciones; es una aproximación.",
        drawdownLabel: "Drawdown actual",
        atMaximumNote: "En el máximo del rango",
        lastRegistroPrefix: "Último registro:",
        viewEvolution: "Ver evolución completa",
        viewRegistro: "Ver registro",
    },
    miniChart: {
        title: "Tendencia en el rango",
        description: "Totales guardados por mercado frente al coste invertido actual.",
        investedLineLabel: "Invertido actual",
        emptyMessage: "No hay suficientes registros valorados en este rango para trazar la tendencia.",
        yAxisLabel: "Valor (€)",
    },
    marketsTable: {
        caption: "Resumen actual, beneficio estimado, extremos y drawdown por mercado",
        columns: {
            market: "Mercado",
            trend: "Tendencia",
            value: "Valor actual",
            profitLoss: "P/L estimado",
            maximum: "Máximo del rango",
            minimum: "Mínimo del rango",
            drawdown: "Drawdown actual",
        },
        sparklineLabel: "Evolución de",
    },
    changesTable: {
        caption: "Cambios de valoración por periodo y mercado con su registro de referencia",
        columns: {
            period: "Periodo",
            baseline: "Registro base",
        },
        periods: {
            previous: "Registro anterior",
            "7d": "7 días",
            "30d": "30 días",
            "90d": "90 días",
            "1y": "1 año",
            total: "Inicio del rango",
        },
    },
    coverage: {
        distinctItems: "Items distintos",
        distinctItemsNote: "Posiciones actuales con cantidad positiva",
        units: "Unidades totales",
        unitsNote: "Suma de unidades en cartera actual",
        registroCount: "Registros en el rango",
        registroCountNote: "Consultas guardadas en el periodo activo",
        firstRegistro: "Primer registro",
        lastRegistro: "Último registro",
        holdingsNote:
            "Los conteos de items, unidades y el coste invertido reflejan las posiciones actuales de la cartera.",
    },
    nullReasons: {
        noRegistros: "Sin registros en el rango",
        gamerpayClosed: "GamerPay cerró en mayo de 2026; sin precio en el último registro",
        missingPrice: "Precio o total ausente en el último registro",
        missingExtreme: "Sin observaciones positivas en el rango",
        missingBaseline: "Sin registro base dentro del rango para este periodo",
        missingChangeValue: "Falta total en el registro base o en el cierre",
        zeroBase: "Porcentaje no calculable porque el valor base es cero",
        noDrawdown: "Sin drawdown disponible por falta de valoración actual",
    },
    empty: {
        noHistoryTitle: "Todavía no tienes registros guardados",
        noHistoryDescription:
            "Este visor es de solo lectura. Crea tu primer registro desde SkinHolder Desktop o la app Android para consultar la valoración y estadísticas de tu cartera.",
        noRangeTitle: "Sin registros en este rango de fechas",
        noRangeDescription:
            "No existen registros guardados dentro del rango seleccionado. Cambia el rango a Todo o crea nuevos registros desde SkinHolder Desktop o la app Android.",
        resetRange: "Ver todo el histórico",
    },
    error: {
        title: "No se pudo cargar el resumen",
        evolutionFallback: "No se pudo actualizar la serie de tendencia.",
    },
    updating: "Actualizando datos…",
} as const;
