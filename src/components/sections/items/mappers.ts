import type {
    HoldingDto,
    ItemSnapshotDto,
    ItemsDto,
    Market,
    MarketFilter,
    MarketMap,
    RegistroPointDto,
} from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy.ts";
import { formatMoney } from "../../../lib/format.ts";
import { MARKET_CHART_TOKEN, MARKET_ORDER } from "../../../lib/markets.ts";
import { CHART_TOKENS, type LineSeries, type PointAnnotation, type ReferenceLine } from "../../charts/types.ts";

export const ITEMS_PAGE_SIZE = 8;

export interface RowsPerPageInput {
    availableHeight: number;
    headerHeight: number;
    rowHeight: number;
    paginationHeight: number;
    totalCount: number;
}

export function computeRowsPerPage({
    availableHeight,
    headerHeight,
    rowHeight,
    paginationHeight,
    totalCount,
}: RowsPerPageInput): number {
    if (!(rowHeight > 0)) return ITEMS_PAGE_SIZE;
    const rowsWithin = (height: number) =>
        Math.max(1, Math.floor((height - headerHeight) / (Math.floor(rowHeight) + 1)));
    const rows = rowsWithin(availableHeight);
    return rows >= totalCount ? rows : rowsWithin(availableHeight - paginationHeight);
}

export function pageContaining(index: number, rowsPerPage: number, totalCount: number): number {
    const lastIndex = Math.max(0, totalCount - 1);
    return Math.floor(Math.min(Math.max(0, index), lastIndex) / rowsPerPage) + 1;
}

export const ITEMS_SORT_KEYS = [
    "name",
    "quantity",
    "averagePurchasePrice",
    "invested",
    "price",
    "value",
    "profitLoss",
    "change7d",
    "change30d",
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
    totalUnits: number;
    totalInvested: number;
}

export interface ItemHoldingContext {
    itemId: number;
    averagePurchasePrice: number | null;
    invested: number | null;
    breakEven: MarketMap<number | null>;
}

type HistoryObservation = { value: number; registro: RegistroPointDto };

export interface ItemMarketSummary {
    market: Market;
    lastPrice: HistoryObservation | null;
    lastValue: HistoryObservation | null;
    maximumPrice: HistoryObservation | null;
    minimumPrice: HistoryObservation | null;
    breakEven: number | null;
}

export function resolveTableMarket(filter: MarketFilter, selected: Market): Market {
    return filter === "all" ? selected : filter;
}

function isItemsSortKey(value: string | null): value is ItemsSortKey {
    return value !== null && (ITEMS_SORT_KEYS as readonly string[]).includes(value);
}

function isMarket(value: string | null): value is Market {
    return value !== null && (MARKET_ORDER as readonly string[]).includes(value);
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

const COMBINING_MARKS = /\p{M}/gu;
const NON_ALPHANUMERIC = /[^\p{L}\p{N}]+/gu;

function foldSearchText(value: string): string {
    return value.normalize("NFKD").replace(COMBINING_MARKS, "").toLowerCase();
}

export function filterHoldingsByQuery(holdings: readonly HoldingDto[], query: string): HoldingDto[] {
    const terms = [...new Set(foldSearchText(query).split(NON_ALPHANUMERIC))].filter(Boolean);
    if (terms.length === 0) return [...holdings];
    return holdings.filter(item => {
        const name = foldSearchText(item.name).replace(NON_ALPHANUMERIC, "");
        return terms.every(term => name.includes(term));
    });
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
        case "change7d":
            return marketData?.changes["7d"]?.percent ?? null;
        case "change30d":
            return marketData?.changes["30d"]?.percent ?? null;
    }
}

const itemNameCollator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });

export function sortHoldings(
    holdings: readonly HoldingDto[],
    market: Market,
    sortKey: ItemsSortKey,
    direction: SortDirection,
): HoldingDto[] {
    const sign = direction === "asc" ? 1 : -1;
    return holdings.toSorted((left, right) => {
        const a = getHoldingSortValue(left, market, sortKey);
        const b = getHoldingSortValue(right, market, sortKey);
        if (a === null) return b === null ? 0 : 1;
        if (b === null) return -1;
        const comparison =
            typeof a === "number" && typeof b === "number" ? a - b : itemNameCollator.compare(String(a), String(b));
        return sign * comparison;
    });
}

export function summarizeHoldingsTotals(holdings: readonly HoldingDto[]): HoldingsSummaryTotals {
    let totalUnits = 0;
    let totalInvested = 0;
    for (const item of holdings) {
        totalUnits += item.quantity;
        if (item.invested !== null) totalInvested += item.invested;
    }
    return {
        totalUnits,
        totalInvested,
    };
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
            csfloat: match.markets.csfloat?.breakEven ?? null,
            buff: match.markets.buff?.breakEven ?? null,
        },
    };
}

export function computeHistoryMarketStats(
    history: readonly ItemSnapshotDto[],
    visibleMarkets: readonly Market[],
    holdingContext: ItemHoldingContext | null,
): ItemMarketSummary[] {
    return visibleMarkets.map(market => {
        let lastPrice: HistoryObservation | null = null;
        let lastValue: HistoryObservation | null = null;
        let maximumPrice: HistoryObservation | null = null;
        let minimumPrice: HistoryObservation | null = null;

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

        const breakEven = holdingContext?.breakEven[market] ?? null;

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

export function buildItemPriceSeries(
    history: readonly ItemSnapshotDto[],
    visibleMarkets: readonly Market[],
): LineSeries[] {
    return visibleMarkets.map(market => ({
        id: market,
        label: copy.common.markets[market],
        colorToken: MARKET_CHART_TOKEN[market],
        points: history.map(snapshot => ({
            x: snapshot.registro.date,
            key: String(snapshot.registro.registroId),
            y: snapshot.markets[market]?.price ?? null,
        })),
    }));
}

export function buildItemValueSeries(
    history: readonly ItemSnapshotDto[],
    visibleMarkets: readonly Market[],
    isApproximation: boolean,
): LineSeries[] {
    return visibleMarkets.map(market => ({
        id: `${market}-value`,
        label: copy.common.markets[market],
        colorToken: MARKET_CHART_TOKEN[market],
        isApproximation,
        points: history.map(snapshot => ({
            x: snapshot.registro.date,
            key: String(snapshot.registro.registroId),
            y: snapshot.markets[market]?.value ?? null,
        })),
    }));
}

export function buildItemPriceReferenceLines(
    holdingContext: ItemHoldingContext | null,
    marketFilter: MarketFilter,
): ReferenceLine[] {
    if (!holdingContext) return [];
    const lines: ReferenceLine[] = [];
    if (holdingContext.averagePurchasePrice !== null) {
        lines.push({
            id: "average-purchase-price",
            value: holdingContext.averagePurchasePrice,
            label: copy.items.detail.averageCostRef,
            colorToken: CHART_TOKENS.invested,
            dashed: true,
        });
    }
    if (marketFilter !== "all") {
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
    if (!holdingContext || holdingContext.invested === null) return [];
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
    const token = MARKET_CHART_TOKEN[marketFilter];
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
