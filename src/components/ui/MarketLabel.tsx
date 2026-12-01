import { copy } from "../../lib/copy/index.ts";

export type MarketKey = "steam" | "gamerpay" | "csfloat";

export interface MarketLabelProps {
    market: MarketKey;
    showHistoricalNote?: boolean;
    className?: string;
}

const SWATCH_CLASS: Record<MarketKey, string> = {
    steam: "swatch-steam",
    gamerpay: "swatch-gamerpay",
    csfloat: "swatch-csfloat",
};

const MARKET_NAME: Record<MarketKey, string> = {
    steam: copy.common.markets.steam,
    gamerpay: copy.common.markets.gamerpay,
    csfloat: copy.common.markets.csfloat,
};

export function MarketLabel({ market, showHistoricalNote = true, className = "" }: MarketLabelProps) {
    return (
        <span className={`inline-flex flex-wrap items-center gap-2 ${className}`.trim()}>
            <span
                aria-hidden="true"
                className={`inline-block h-2.5 w-2.5 shrink-0 rounded-none ${SWATCH_CLASS[market]}`}
            />
            <span className="font-semibold text-ink">{MARKET_NAME[market]}</span>
            {market === "gamerpay" && showHistoricalNote && (
                <span className="text-[12px] font-medium text-muted">({copy.common.markets.gamerpayHistorical})</span>
            )}
        </span>
    );
}
