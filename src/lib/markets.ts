import type { Market, MarketFilter, MarketMap } from "./api/types.ts";

export const MARKET_ORDER: readonly Market[] = ["steam", "gamerpay", "csfloat"];

export const MARKET_CHART_TOKEN: Record<Market, string> = {
    steam: "var(--color-market-steam)",
    gamerpay: "var(--color-market-gamerpay)",
    csfloat: "var(--color-market-csfloat)",
};

export function getOrderedMarkets<T>(map: MarketMap<T>): Market[] {
    return MARKET_ORDER.filter(market => map[market] !== undefined);
}

export function getVisibleMarkets(filter: MarketFilter): Market[] {
    return filter === "all" ? [...MARKET_ORDER] : [filter];
}
