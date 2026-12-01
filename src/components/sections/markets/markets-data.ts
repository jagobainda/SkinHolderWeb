import { CHART_TOKENS, type BarDatum, type LineSeries } from "../../charts/index.ts";
import type {
    ItemSpreadDto,
    LiquidationDto,
    Market,
    MarketComparisonPointDto,
    MarketMap,
    MarketSaleFeeDto,
    RegistroPointDto,
} from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy.ts";
import { formatMoney, formatPoints } from "../../../lib/format.ts";
import { getOrderedMarkets } from "../../../lib/markets.ts";

export type PairMetric = "spread" | "ratio";
export type MarketPair = { key: string; market: Market; referenceMarket: Market };
export type PairValues = { spread: number | null; ratio: number | null };
export type HistoryRow = { registro: RegistroPointDto; pairs: Record<string, PairValues> };
export type LiquidationRow = LiquidationDto & {
    market: Market;
    feeAmount: number | null;
    coveragePercent: number | null;
};

const PAIR_STROKE: Record<string, Pick<LineSeries, "colorToken" | "dashed" | "dotted">> = {
    "steam-gamerpay": { colorToken: CHART_TOKENS.ink },
    "steam-csfloat": { colorToken: CHART_TOKENS.neutral, dashed: true },
    "gamerpay-csfloat": { colorToken: CHART_TOKENS.ink, dotted: true },
};

export function getPairs(history: readonly MarketComparisonPointDto[]): MarketPair[] {
    const pairs = new Map<string, MarketPair>();
    for (const point of history) {
        for (const { market, referenceMarket } of point.comparisons) {
            const key = `${market}-${referenceMarket}`;
            if (!pairs.has(key)) pairs.set(key, { key, market, referenceMarket });
        }
    }
    return [...pairs.values()];
}

export function pairLabel(pair: MarketPair, metric: PairMetric): string {
    const separator = metric === "spread" ? " − " : " / ";
    return copy.common.markets[pair.market] + separator + copy.common.markets[pair.referenceMarket];
}

function pairValues(point: MarketComparisonPointDto, pair: MarketPair): PairValues {
    const found = point.comparisons.find(
        comparison => comparison.market === pair.market && comparison.referenceMarket === pair.referenceMarket,
    );
    return { spread: found?.spread ?? null, ratio: found?.ratio ?? null };
}

export function buildPairSeries(history: readonly MarketComparisonPointDto[], metric: PairMetric): LineSeries[] {
    return getPairs(history).map(pair => ({
        id: pair.key,
        label: pairLabel(pair, metric),
        ...(PAIR_STROKE[pair.key] ?? { colorToken: CHART_TOKENS.neutral }),
        points: history.map(point => ({
            x: point.registro.date,
            key: String(point.registro.registroId),
            y: pairValues(point, pair)[metric],
        })),
    }));
}

export function buildHistoryRows(history: readonly MarketComparisonPointDto[]): HistoryRow[] {
    const pairs = getPairs(history);
    return history
        .map(point => ({
            registro: point.registro,
            pairs: Object.fromEntries(pairs.map(pair => [pair.key, pairValues(point, pair)])),
        }))
        .reverse();
}

export function buildSpreadBars(topSpreads: readonly ItemSpreadDto[]): BarDatum[] {
    return topSpreads.map(item => ({ id: String(item.itemId), label: item.name, value: item.spread }));
}

export function buildLiquidationRows(liquidation: MarketMap<LiquidationDto>): LiquidationRow[] {
    return getOrderedMarkets(liquidation).map(market => {
        const row = liquidation[market] as LiquidationDto;
        const { grossPricedValue, netValue, pricedUnits, holdingUnits } = row;
        return {
            ...row,
            market,
            feeAmount: grossPricedValue !== null && netValue !== null ? grossPricedValue - netValue : null,
            coveragePercent: holdingUnits > 0 ? (pricedUnits / holdingUnits) * 100 : null,
        };
    });
}

export function describeSaleFee(fee: MarketSaleFeeDto): string {
    const text = copy.markets.liquidation.fee;
    const percents = [text.base(formatPoints(fee.basePercent))];
    if (fee.gamePercent !== null) percents.push(text.game(formatPoints(fee.gamePercent)));
    const description = `${percents.join(" + ")} ${text[fee.basis]}`;
    return fee.minimumFee === null ? description : `${description} · ${text.minimum(formatMoney(fee.minimumFee))}`;
}

export function grossNullReason(row: LiquidationRow): string {
    const reasons = copy.markets.liquidation.reasons;
    if (row.holdingUnits === 0) return reasons.noHoldings;
    return row.market === "gamerpay" ? copy.markets.nullReasons.gamerpayClosed : reasons.noGross;
}

export function netNullReason(row: LiquidationRow): string {
    return row.unavailableReason ? copy.markets.liquidation.reasons[row.unavailableReason] : grossNullReason(row);
}
