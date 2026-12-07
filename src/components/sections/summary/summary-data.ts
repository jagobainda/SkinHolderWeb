import { CHART_TOKENS, type LineSeries, type ReferenceLine } from "../../charts/index.ts";
import type { ChangeDto, EvolutionDto, Market, MarketFilter, StatsSummaryDto } from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy.ts";
import { MARKET_CHART_TOKEN } from "../../../lib/markets.ts";

function getMarketMissingReason(hasRegistros: boolean): string {
    if (!hasRegistros) return copy.summary.nullReasons.noRegistros;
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
            nullReason: getMarketMissingReason(hasRegistros),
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
            nullReason: getMarketMissingReason(hasRegistros),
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

export function buildEvolutionLineSeries(evolution: EvolutionDto, markets: readonly Market[]): LineSeries[] {
    if (evolution.points.length === 0) return [];
    const series: LineSeries[] = markets.map(market => ({
        id: market,
        label: copy.common.markets[market],
        colorToken: MARKET_CHART_TOKEN[market],
        points: evolution.points.map(point => ({
            x: point.registro.date,
            key: String(point.registro.registroId),
            y: point.values[market] ?? null,
        })),
    }));
    if (evolution.points.some(point => point.invested !== null)) {
        series.push({
            id: "invested",
            label: copy.summary.series.investedLineLabel,
            colorToken: CHART_TOKENS.invested,
            dashed: true,
            curve: "stepAfter",
            isApproximation: evolution.isApproximation,
            points: evolution.points.map(point => ({
                x: point.registro.date,
                key: String(point.registro.registroId),
                y: point.invested,
            })),
        });
    }
    return series;
}

export function buildEvolutionReferenceLines(evolution: EvolutionDto): ReferenceLine[] {
    if (evolution.points.length === 0 || evolution.investedLine === null) return [];
    if (evolution.points.some(point => point.invested !== null)) return [];
    return [
        {
            id: "invested",
            value: evolution.investedLine,
            label: copy.summary.hero.investedLabel,
            colorToken: CHART_TOKENS.invested,
            dashed: true,
            isApproximation: evolution.isApproximation,
        },
    ];
}
