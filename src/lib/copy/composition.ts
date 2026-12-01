import { markets } from "./markets.ts";

export const composition = {
    updating: markets.updating,
    errorTitle: "No se ha podido cargar la composición",
    empty: markets.empty,
    detailMarketLabel: "Mercado en detalle",
    approxReason:
        "Valor por item = precio del último registro del rango × cantidad actual. Pesos, concentración y grupos usan esa valoración.",
    concentration: {
        number: "01",
        title: "Concentración",
        hhiLabel: "Índice HHI",
        hhiSentence: (hhi: string, level: string, items: string) =>
            `${hhi}: concentración ${level}; equivale a tener ~${items} items de igual peso.`,
        levels: {
            low: "baja",
            moderate: "moderada",
            high: "alta",
        },
        hhiExplanation:
            "El HHI suma los cuadrados del peso de cada item (de 0 a 1). Su inverso, 1/HHI, es el número de items de igual peso que darían la misma concentración. Umbrales orientativos: menos de 0,15 es baja, de 0,15 a 0,25 moderada y más de 0,25 alta.",
        top1Label: "Peso del mayor item",
        top5Label: "Peso de los 5 mayores",
        top10Label: "Peso de los 10 mayores",
        noValuedHoldings: "Ninguna posición tiene precio en este mercado",
        tableCaption: "Concentración por mercado: peso de los mayores items e índice HHI",
        columns: {
            market: "Mercado",
            top1: "Top 1",
            top5: "Top 5",
            top10: "Top 10",
            hhi: "HHI",
            equivalent: "Items equivalentes",
        },
    },
    pareto: {
        number: "02",
        title: "Curva de Pareto",
        chartTitle: "Peso acumulado de los items ordenados por valor",
        chartDescription:
            "Cada barra es el peso de un item y la línea el peso acumulado de los mayores items. Solo cuentan las posiciones con precio.",
        topLabel: (count: number) => `Top ${count}`,
        emptyMessage: "Ninguna posición tiene precio en este mercado: no hay curva de Pareto.",
    },
    groups: {
        metricLabel: "Medida de los gráficos de distribución",
        metrics: {
            value: "Valor",
            units: "Unidades",
            items: "Items",
        },
        chartDescription: "Grupos ordenados según la medida elegida. Los conteos incluyen posiciones sin precio.",
        emptyValueMessage: "Ningún grupo tiene precio en este mercado. Cambia la medida a unidades o items.",
        emptyMessage: "No hay posiciones en este grupo.",
        tableCaption: (dimension: string) => `Distribución por ${dimension}: items, unidades y valor`,
        noValue: "Ningún item de este grupo tiene precio",
        columns: {
            group: "Grupo",
            items: "Items",
            units: "Unidades",
            value: "Valor",
        },
    },
    dimensions: {
        type: { number: "03", title: "Por tipo", noun: "tipo" },
        wear: { number: "04", title: "Por desgaste", noun: "desgaste" },
        statTrak: { number: "05", title: "StatTrak™", noun: "StatTrak™" },
        souvenir: { number: "06", title: "Souvenir", noun: "Souvenir" },
        weapon: { number: "07", title: "Por arma", noun: "arma" },
    },
    groupLabels: {
        type: {
            knife: "Cuchillo",
            gloves: "Guantes",
            weaponSkin: "Skin de arma",
            sticker: "Pegatina",
            container: "Contenedor",
            capsule: "Cápsula",
            agent: "Agente",
            patch: "Parche",
            graffiti: "Grafiti",
            musicKit: "Kit de música",
            charm: "Colgante",
            other: "Otros",
        },
        wear: {
            FN: "Recién fabricado (FN)",
            MW: "Casi nuevo (MW)",
            FT: "Algo desgastado (FT)",
            WW: "Bastante desgastado (WW)",
            BS: "Deplorable (BS)",
            none: "Sin desgaste",
        },
        statTrak: {
            true: "Con StatTrak™",
            false: "Sin StatTrak™",
        },
        souvenir: {
            true: "Souvenir",
            false: "No Souvenir",
        },
        weapon: {
            none: "Sin arma",
        },
    },
} as const;
