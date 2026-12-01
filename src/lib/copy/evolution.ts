export const evolution = {
    sectionSeries: {
        number: "01",
        title: "Serie de valoración",
    },
    sectionDrawdown: {
        number: "02",
        title: "Drawdown y peor episodio",
    },
    sectionPerformance: {
        number: "03",
        title: "Rentabilidades por periodo y rachas",
    },
    sectionPoints: {
        number: "04",
        title: "Serie de cierres",
    },
    series: {
        chartTitle: "Evolución por mercado",
        chartDescription: "Totales guardados por mercado frente a la línea constante de coste invertido actual.",
        investedLineLabel: "Invertido actual",
        investedApproxReason:
            "Coste actual de las posiciones mostrado como línea constante; no representa el coste histórico en cada fecha.",
        pointsMeta: "puntos",
        granularityPrefix: "Agrupación:",
        emptyMessage: "No hay puntos valorados en este rango para trazar la evolución.",
        yAxisLabel: "Valor (€)",
    },
    drawdown: {
        detailMarketLabel: "Mercado en gráfico",
        chartTitle: "Caída desde máximo acumulado",
        chartDescription:
            "Porcentaje por debajo del máximo observado hasta cada cierre. El peor episodio se calcula sobre todos los registros del rango.",
        emptyMessage: "No hay suficientes observaciones con precio para calcular el drawdown en este mercado.",
        tableCaption: "Drawdown actual y peor episodio por mercado",
        columns: {
            market: "Mercado",
            current: "Drawdown actual",
            worstDrop: "Peor caída",
            peak: "Pico",
            valley: "Valle",
            recovery: "Recuperación",
        },
        unrecovered: "Sin recuperar",
        noEpisode: "Sin caída registrada en el rango",
        noCurrentDrawdown: "Sin observaciones valoradas en el rango",
    },
    performance: {
        cadenceLabel: "Cadencia del análisis",
        cadences: {
            month: "Mensual",
            week: "Semanal",
            day: "Diaria",
        },
        cadenceUnits: {
            month: "meses",
            week: "semanas",
            day: "días",
        },
        heatmapTitle: "Mapa de rentabilidades",
        heatmapDescription:
            "Rentabilidad simple entre cierres de periodos consecutivos. Los huecos sin base consecutiva se muestran sin dato.",
        heatmapEmpty: "No hay periodos con cierre registrado para este mercado.",
        heatmapTruncatedNote:
            "Mostrando las últimas 16 semanas con registros; consulta la tabla inferior para el detalle completo.",
        summaryCaption: "Métricas de rentabilidad, volatilidad y rachas por mercado",
        columns: {
            market: "Mercado",
            best: "Mejor periodo",
            worst: "Peor periodo",
            volatility: "Volatilidad",
            positivePercent: "Periodos positivos",
            longestPositive: "Racha + máx.",
            longestNegative: "Racha − máx.",
            currentStreak: "Racha actual",
            observed: "Cierres / válidos",
        },
        streakPositiveLabel: "Racha positiva",
        streakNegativeLabel: "Racha negativa",
        streakNeutralLabel: "Sin racha activa",
        detailTitle: "Detalle de cierres por periodo",
        detailShowAll: "Mostrar todos los periodos",
        detailShowLess: "Mostrar menos",
        detailCaption: "Cierres y rentabilidades del periodo seleccionado",
        detailColumns: {
            period: "Periodo",
            close: "Registro de cierre",
            returnPercent: "Rentabilidad %",
            returnAbsolute: "Cambio €",
        },
        nullReasons: {
            noBestOrWorst: "Sin periodos con rentabilidad calculable",
            volatilityNeedsTwo: "Requiere al menos dos periodos con rentabilidad calculable",
            noCalculableReturns: "Sin periodos con rentabilidad calculable",
            noConsecutiveBase: "Sin cierre válido en el periodo anterior consecutivo",
            zeroBase: "Porcentaje no calculable por base cero",
        },
    },
    pointsTable: {
        caption: "Puntos de la serie de evolución con registro de cierre e inicio de periodo",
        showAll: "Mostrar todos los puntos",
        showLess: "Mostrar los 12 más recientes",
        columns: {
            registro: "Registro",
            date: "Fecha de cierre",
            periodStart: "Inicio de periodo",
        },
        notGrouped: "Punto por registro",
        missingValue: "Sin total registrado en este mercado",
        gamerpayClosed: "GamerPay cerrado o sin total en este registro",
    },
    empty: {
        noHistoryTitle: "Todavía no tienes registros guardados",
        noHistoryDescription:
            "Este visor es de solo lectura. Crea registros desde SkinHolder Desktop o la app Android para analizar la evolución histórica de tu cartera.",
        noRangeTitle: "Sin registros en este rango de fechas",
        noRangeDescription:
            "No hay registros dentro del rango seleccionado. Cambia el rango a Todo o crea nuevos registros desde SkinHolder Desktop o la app Android.",
        resetRange: "Ver todo el histórico",
    },
    error: {
        title: "No se pudo cargar la evolución",
    },
    updating: "Actualizando datos…",
} as const;
