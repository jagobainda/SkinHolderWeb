import type {
    HoldingDto,
    ItemSnapshotDto,
    ItemsDto,
    Market,
    MarketFilter,
    MarketMap,
    PositionGroupDto,
    PriceExtremeDto,
    RegistroPointDto,
} from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy/index.ts";
import { formatMoney } from "../../../lib/format.ts";
import { CHART_TOKENS, type LineSeries, type PointAnnotation, type ReferenceLine } from "../../charts/types.ts";

export const MARKET_ORDER: readonly Market[] = ["steam", "gamerpay", "csfloat"] as const;

export const ITEMS_SORT_KEYS = [
    "name",
    "quantity",
    "averagePurchasePrice",
    "invested",
    "price",
    "value",
    "profitLoss",
    "weightPercent",
    "changePrevious",
    "change7d",
    "change30d",
    "maximumPrice",
    "minimumPrice",
    "breakEven",
] as const;

export type ItemsSortKey = (typeof ITEMS_SORT_KEYS)[number];
export type SortDirection = "asc" | "desc";

export interface ItemsTableUrlState {
    q: string;
    sort: ItemsSortKey;
    dir: SortDirection;
    tableMarket: Market;
}

export interface HoldingsSummaryTotals {
    totalPositions: number;
    totalUnits: number;
    totalInvested: number;
}

export interface PositionMarketRow {
    market: Market;
    profit: PositionGroupDto;
    loss: PositionGroupDto;
    breakEven: PositionGroupDto;
    unpricedCount: number;
}

export interface ItemHoldingContext {
    itemId: number;
    averagePurchasePrice: number;
    invested: number;
    breakEven: MarketMap<number | null>;
}

export interface ItemMarketSummary {
    market: Market;
    lastPrice: { value: number; registro: RegistroPointDto } | null;
    lastValue: { value: number; registro: RegistroPointDto } | null;
    maximumPrice: PriceExtremeDto | null;
    minimumPrice: PriceExtremeDto | null;
    breakEven: number | null;
}

export function getVisibleMarkets(filter: MarketFilter): Market[] {
    if (filter === "all") return [...MARKET_ORDER];
    return [filter];
}

export function resolveTableMarket(filter: MarketFilter, selected: Market): Market {
    return filter === "all" ? selected : filter;
}

function isItemsSortKey(value: string | null): value is ItemsSortKey {
    return value !== null && (ITEMS_SORT_KEYS as readonly string[]).includes(value);
}

function isMarket(value: string | null): value is Market {
    return value === "steam" || value === "gamerpay" || value === "csfloat";
}

export function parseItemsTableParams(params: URLSearchParams, marketFilter: MarketFilter): ItemsTableUrlState {
    const rawQ = params.get("q") ?? "";
    const rawSort = params.get("sort");
    const rawDir = params.get("dir");
    const rawTableMarket = params.get("tableMarket");

    const sort: ItemsSortKey = isItemsSortKey(rawSort) ? rawSort : "value";
    const dir: SortDirection = rawDir === "asc" || rawDir === "desc" ? rawDir : sort === "name" ? "asc" : "desc";
    const tableMarket: Market =
        marketFilter !== "all" ? marketFilter : isMarket(rawTableMarket) ? rawTableMarket : "steam";

    return {
        q: rawQ.trim(),
        sort,
        dir,
        tableMarket,
    };
}

export function filterHoldingsByQuery(holdings: readonly HoldingDto[], query: string): HoldingDto[] {
    const normalized = query.trim().toLocaleLowerCase("es");
    if (!normalized) return [...holdings];
    return holdings.filter(item => item.name.toLocaleLowerCase("es").includes(normalized));
}

export function getHoldingSortValue(
    holding: HoldingDto,
    market: Market,
    sortKey: ItemsSortKey,
): string | number | null {
    const marketData = holding.markets[market];
    switch (sortKey) {
        case "name":
            return holding.name;
        case "quantity":
            return holding.quantity;
        case "averagePurchasePrice":
            return holding.averagePurchasePrice;
        case "invested":
            return holding.invested;
        case "price":
            return marketData?.price ?? null;
        case "value":
            return marketData?.value ?? null;
        case "profitLoss":
            return marketData?.profitLoss?.absolute ?? null;
        case "weightPercent":
            return marketData?.weightPercent ?? null;
        case "changePrevious":
            return marketData?.changes.previous?.percent ?? null;
        case "change7d":
            return marketData?.changes["7d"]?.percent ?? null;
        case "change30d":
            return marketData?.changes["30d"]?.percent ?? null;
        case "maximumPrice":
            return marketData?.maximumPrice?.value ?? null;
        case "minimumPrice":
            return marketData?.minimumPrice?.value ?? null;
        case "breakEven":
            return marketData?.breakEven ?? null;
    }
}

export function summarizeHoldingsTotals(holdings: readonly HoldingDto[]): HoldingsSummaryTotals {
    let totalUnits = 0;
    let totalInvested = 0;
    for (const item of holdings) {
        totalUnits += item.quantity;
        totalInvested += item.invested;
    }
    return {
        totalPositions: holdings.length,
        totalUnits,
        totalInvested,
    };
}

export function buildPositionSummaryRows(
    positions: ItemsDto["positions"],
    visibleMarkets: readonly Market[],
): PositionMarketRow[] {
    const rows: PositionMarketRow[] = [];
    for (const market of visibleMarkets) {
        const entry = positions[market];
        if (!entry) continue;
        rows.push({
            market,
            profit: entry.profit,
            loss: entry.loss,
            breakEven: entry.breakEven,
            unpricedCount: entry.unpricedCount,
        });
    }
    return rows;
}

export function extractItemHoldingContext(itemsDto: ItemsDto, itemId: number): ItemHoldingContext | null {
    const match = itemsDto.holdings.items.find(item => item.itemId === itemId);
    if (!match) return null;
    return {
        itemId: match.itemId,
        averagePurchasePrice: match.averagePurchasePrice,
        invested: match.invested,
        breakEven: {
            steam: match.markets.steam?.breakEven ?? null,
            gamerpay: match.markets.gamerpay?.breakEven ?? null,
            csfloat: match.markets.csfloat?.breakEven ?? null,
        },
    };
}

export function computeHistoryMarketStats(
    history: readonly ItemSnapshotDto[],
    visibleMarkets: readonly Market[],
    holdingContext: ItemHoldingContext | null,
): ItemMarketSummary[] {
    return visibleMarkets.map(market => {
        let lastPrice: { value: number; registro: RegistroPointDto } | null = null;
        let lastValue: { value: number; registro: RegistroPointDto } | null = null;
        let maximumPrice: PriceExtremeDto | null = null;
        let minimumPrice: PriceExtremeDto | null = null;

        for (const snapshot of history) {
            const point = snapshot.markets[market];
            if (!point) continue;
            if (point.price !== null) {
                lastPrice = { value: point.price, registro: snapshot.registro };
                if (maximumPrice === null || point.price > maximumPrice.value) {
                    maximumPrice = { value: point.price, registro: snapshot.registro };
                }
                if (minimumPrice === null || point.price < minimumPrice.value) {
                    minimumPrice = { value: point.price, registro: snapshot.registro };
                }
            }
            if (point.value !== null) {
                lastValue = { value: point.value, registro: snapshot.registro };
            }
        }

        const breakEven = market === "gamerpay" ? null : (holdingContext?.breakEven[market] ?? null);

        return {
            market,
            lastPrice,
            lastValue,
            maximumPrice,
            minimumPrice,
            breakEven,
        };
    });
}

function getMarketColorToken(market: Market): string {
    return CHART_TOKENS[market];
}

export function buildItemPriceSeries(
    history: readonly ItemSnapshotDto[],
    visibleMarkets: readonly Market[],
): LineSeries[] {
    return visibleMarkets.map(market => ({
        id: market,
        label: copy.common.markets[market],
        colorToken: getMarketColorToken(market),
        note: market === "gamerpay" ? copy.common.markets.gamerpayHistorical : undefined,
        points: history.map(snapshot => ({
            x: snapshot.registro.date,
            y: snapshot.markets[market]?.price ?? null,
        })),
    }));
}

export function buildItemValueSeries(
    history: readonly ItemSnapshotDto[],
    visibleMarkets: readonly Market[],
): LineSeries[] {
    return visibleMarkets.map(market => ({
        id: `${market}-value`,
        label: copy.common.markets[market],
        colorToken: getMarketColorToken(market),
        isApproximation: true,
        note: market === "gamerpay" ? copy.common.markets.gamerpayHistorical : undefined,
        points: history.map(snapshot => ({
            x: snapshot.registro.date,
            y: snapshot.markets[market]?.value ?? null,
        })),
    }));
}

export function buildItemPriceReferenceLines(
    holdingContext: ItemHoldingContext | null,
    marketFilter: MarketFilter,
): ReferenceLine[] {
    if (!holdingContext) return [];
    const lines: ReferenceLine[] = [
        {
            id: "average-purchase-price",
            value: holdingContext.averagePurchasePrice,
            label: copy.items.detail.averageCostRef,
            colorToken: CHART_TOKENS.invested,
            dashed: true,
        },
    ];
    if (marketFilter !== "all" && marketFilter !== "gamerpay") {
        const breakEven = holdingContext.breakEven[marketFilter];
        if (typeof breakEven === "number") {
            lines.push({
                id: `break-even-${marketFilter}`,
                value: breakEven,
                label: copy.items.detail.breakEvenRef,
                colorToken: CHART_TOKENS.accent,
                dashed: true,
            });
        }
    }
    return lines;
}

export function buildItemValueReferenceLines(holdingContext: ItemHoldingContext | null): ReferenceLine[] {
    if (!holdingContext) return [];
    return [
        {
            id: "invested",
            value: holdingContext.invested,
            label: copy.items.detail.investedRef,
            colorToken: CHART_TOKENS.invested,
            dashed: true,
            isApproximation: true,
        },
    ];
}

export function buildItemPriceAnnotations(
    stats: readonly ItemMarketSummary[],
    marketFilter: MarketFilter,
): PointAnnotation[] {
    if (marketFilter === "all") return [];
    const entry = stats.find(item => item.market === marketFilter);
    if (!entry) return [];

    const annotations: PointAnnotation[] = [];
    const token = getMarketColorToken(marketFilter);
    if (entry.maximumPrice) {
        annotations.push({
            x: entry.maximumPrice.registro.date,
            y: entry.maximumPrice.value,
            label: `${copy.items.detail.maxAnnotation} ${formatMoney(entry.maximumPrice.value)}`,
            colorToken: token,
        });
    }
    if (
        entry.minimumPrice &&
        (!entry.maximumPrice || entry.minimumPrice.registro.registroId !== entry.maximumPrice.registro.registroId)
    ) {
        annotations.push({
            x: entry.minimumPrice.registro.date,
            y: entry.minimumPrice.value,
            label: `${copy.items.detail.minAnnotation} ${formatMoney(entry.minimumPrice.value)}`,
            colorToken: token,
        });
    }
    return annotations;
}

export function sortHistoryDescending(history: readonly ItemSnapshotDto[]): ItemSnapshotDto[] {
    return [...history].sort((left, right) => {
        const timeDiff = Date.parse(right.registro.date) - Date.parse(left.registro.date);
        if (timeDiff !== 0) return timeDiff;
        return right.registro.registroId - left.registro.registroId;
    });
}
