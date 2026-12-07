import type { Market } from "../../lib/api/types.ts";
import { copy } from "../../lib/copy.ts";

export type MarketKey = Market;

export interface MarketLabelProps {
    market: MarketKey;
    className?: string;
}

const SWATCH_CLASS: Record<MarketKey, string> = {
    steam: "swatch-steam",
    csfloat: "swatch-csfloat",
    buff: "swatch-buff",
};

const MARKET_NAME: Record<MarketKey, string> = {
    steam: copy.common.markets.steam,
    csfloat: copy.common.markets.csfloat,
    buff: copy.common.markets.buff,
};

export function MarketLabel({ market, className = "" }: MarketLabelProps) {
    return (
        <span className={`inline-flex flex-wrap items-center gap-2 ${className}`.trim()}>
            <span
                aria-hidden="true"
                className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${SWATCH_CLASS[market]}`}
            />
            <span className="font-semibold text-ink">{MARKET_NAME[market]}</span>
        </span>
    );
}
