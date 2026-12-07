import type { Market } from "../../../lib/api/types.ts";

export function resolveDetailMarket(markets: readonly Market[], preferred: Market | null): Market | null {
    return preferred && markets.includes(preferred) ? preferred : (markets[0] ?? null);
}
