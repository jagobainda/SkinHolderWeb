import type { Market } from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy.ts";

export function resolveDetailMarket(markets: readonly Market[], preferred: Market | null): Market | null {
    return preferred && markets.includes(preferred) ? preferred : (markets[0] ?? null);
}

export function missingPriceReason(market: Market): string {
    return market === "gamerpay" ? copy.markets.nullReasons.gamerpayClosed : copy.markets.nullReasons.missingPrice;
}
