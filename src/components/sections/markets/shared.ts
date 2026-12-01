import { CHART_TOKENS } from "../../charts/index.ts";
import type { Market, MarketMap } from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy/index.ts";

export const MARKET_ORDER: readonly Market[] = ["steam", "gamerpay", "csfloat"];

export const MARKET_CHART_TOKEN: Record<Market, string> = {
    steam: CHART_TOKENS.steam,
    gamerpay: CHART_TOKENS.gamerpay,
    csfloat: CHART_TOKENS.csfloat,
};

export function getOrderedMarkets<T>(map: MarketMap<T>): Market[] {
    return MARKET_ORDER.filter(market => map[market] !== undefined);
}

export function resolveDetailMarket(markets: readonly Market[], preferred: Market | null): Market | null {
    return preferred && markets.includes(preferred) ? preferred : (markets[0] ?? null);
}

export function missingPriceReason(market: Market): string {
    return market === "gamerpay" ? copy.markets.nullReasons.gamerpayClosed : copy.markets.nullReasons.missingPrice;
}
