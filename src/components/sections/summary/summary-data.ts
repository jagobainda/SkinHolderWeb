import { CHART_TOKENS, type LineSeries, type ReferenceLine } from "../../charts/index.ts";
import type {
    ChangeDto,
    EvolutionDto,
    Market,
    MarketFilter,
    MarketMap,
    PriceExtremeDto,
    RegistroPointDto,
    StatsSummaryDto,
    SummaryPeriod,
} from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy/index.ts";

export const MARKET_ORDER: readonly Market[] = ["steam", "gamerpay", "csfloat"];

export const SUMMARY_PERIOD_ORDER: readonly SummaryPeriod[] = ["previous", "7d", "30d", "90d", "1y", "total"];

export const MARKET_CHART_TOKEN: Record<Market, string> = {
    steam: CHART_TOKENS.steam,
    gamerpay: CHART_TOKENS.gamerpay,
    csfloat: CHART_TOKENS.csfloat,
};

export function getOrderedMarkets<T>(map: MarketMap<T>): Market[] {
    return MARKET_ORDER.filter(market => Object.prototype.hasOwnProperty.call(map, market));
}

export function getMarketMissingReason(market: Market, hasRegistros: boolean): string {
    if (!hasRegistros) return copy.summary.nullReasons.noRegistros;
    if (market === "gamerpay") return copy.summary.nullReasons.gamerpayClosed;
    return copy.summary.nullReasons.missingPrice;
}

export interface HeroMetric {
    kind: "selected" | "best" | "tied" | "none";
    primaryMarket: Market | null;
    bestMarkets: readonly Market[];
    value: number | null;
    profitLoss: ChangeDto | null;
    drawdown: ChangeDto | null;
    nullReason: string;
}

export function resolveHeroMetric(summary: StatsSummaryDto, marketFilter: MarketFilter): HeroMetric {
    const hasRegistros = summary.registroCount > 0;

    if (marketFilter !== "all") {
        const dto = summary.markets[marketFilter];
        return {
            kind: "selected",
            primaryMarket: marketFilter,
            bestMarkets: summary.bestMarkets,
            value: dto?.value ?? null,
            profitLoss: dto?.profitLoss ?? null,
            drawdown: dto?.drawdown ?? null,
            nullReason: getMarketMissingReason(marketFilter, hasRegistros),
        };
    }

    if (summary.bestMarkets.length > 0) {
        const primaryMarket = summary.bestMarkets[0];
        const dto = summary.markets[primaryMarket];
        return {
            kind: summary.bestMarkets.length > 1 ? "tied" : "best",
            primaryMarket,
            bestMarkets: summary.bestMarkets,
            value: dto?.value ?? null,
            profitLoss: dto?.profitLoss ?? null,
            drawdown: dto?.drawdown ?? null,
            nullReason: getMarketMissingReason(primaryMarket, hasRegistros),
        };
    }

    return {
        kind: "none",
        primaryMarket: null,
        bestMarkets: [],
        value: null,
        profitLoss: null,
        drawdown: null,
        nullReason: hasRegistros ? copy.summary.nullReasons.missingPrice : copy.summary.nullReasons.noRegistros,
    };
}

export function buildSummaryLineSeries(evolution: EvolutionDto | null, markets: readonly Market[]): LineSeries[] {
    if (!evolution || evolution.points.length === 0) return [];
    return markets.map(market => ({
        id: market,
        label: copy.common.markets[market],
        colorToken: MARKET_CHART_TOKEN[market],
        note: market === "gamerpay" ? copy.common.markets.gamerpayHistorical : undefined,
        points: evolution.points.map(point => ({
            x: point.registro.date,
            y: point.values[market] ?? null,
        })),
    }));
}

export function buildSummaryReferenceLines(evolution: EvolutionDto | null): ReferenceLine[] {
    if (!evolution || evolution.points.length === 0) return [];
    return [
        {
            id: "invested",
            value: evolution.investedLine,
            label: copy.summary.miniChart.investedLineLabel,
            colorToken: CHART_TOKENS.invested,
            dashed: true,
            isApproximation: evolution.isApproximation,
        },
    ];
}

export function buildMarketSparklines(
    evolution: EvolutionDto | null,
    markets: readonly Market[],
): MarketMap<(number | null)[]> {
    const result: MarketMap<(number | null)[]> = {};
    for (const market of markets) {
        result[market] = evolution ? evolution.points.map(point => point.values[market] ?? null) : [];
    }
    return result;
}

export interface SummaryMarketRow {
    market: Market;
    isBest: boolean;
    sparkline: (number | null)[];
    value: number | null;
    valueNullReason: string;
    profitLoss: ChangeDto | null;
    maximum: PriceExtremeDto | null;
    minimum: PriceExtremeDto | null;
    drawdown: ChangeDto | null;
}

export function buildSummaryMarketRows(summary: StatsSummaryDto, evolution: EvolutionDto | null): SummaryMarketRow[] {
    const markets = getOrderedMarkets(summary.markets);
    const sparklines = buildMarketSparklines(evolution, markets);
    const hasRegistros = summary.registroCount > 0;
    const bestSet = new Set(summary.bestMarkets);

    return markets.map(market => {
        const dto = summary.markets[market];
        return {
            market,
            isBest: bestSet.has(market),
            sparkline: sparklines[market] ?? [],
            value: dto?.value ?? null,
            valueNullReason: getMarketMissingReason(market, hasRegistros),
            profitLoss: dto?.profitLoss ?? null,
            maximum: dto?.maximum ?? null,
            minimum: dto?.minimum ?? null,
            drawdown: dto?.drawdown ?? null,
        };
    });
}

export interface SummaryChangeCell {
    change: ChangeDto | null;
    nullReason: string;
}

export interface SummaryChangeRow {
    period: SummaryPeriod;
    label: string;
    baseline: RegistroPointDto | null;
    baselineNullReason: string;
    markets: MarketMap<SummaryChangeCell>;
}

export function buildSummaryChangeRows(summary: StatsSummaryDto, markets: readonly Market[]): SummaryChangeRow[] {
    const hasRegistros = summary.registroCount > 0;

    return SUMMARY_PERIOD_ORDER.map(period => {
        const entry = summary.changes[period];
        const marketCells: MarketMap<SummaryChangeCell> = {};

        for (const market of markets) {
            const change = entry ? (entry.markets[market] ?? null) : null;
            let nullReason: string;
            if (!hasRegistros) {
                nullReason = copy.summary.nullReasons.noRegistros;
            } else if (!entry) {
                nullReason = copy.summary.nullReasons.missingBaseline;
            } else if (market === "gamerpay" && summary.markets.gamerpay?.value === null) {
                nullReason = copy.summary.nullReasons.gamerpayClosed;
            } else {
                nullReason = copy.summary.nullReasons.missingChangeValue;
            }
            marketCells[market] = { change, nullReason };
        }

        return {
            period,
            label: copy.summary.changesTable.periods[period],
            baseline: entry?.baseline ?? null,
            baselineNullReason: hasRegistros
                ? copy.summary.nullReasons.missingBaseline
                : copy.summary.nullReasons.noRegistros,
            markets: marketCells,
        };
    });
}
