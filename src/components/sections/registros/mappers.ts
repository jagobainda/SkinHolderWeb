import type {
    AttributionDto,
    AttributionItemDto,
    Market,
    MarketMap,
    RegistroDetailDto,
    RegistroPointDto,
    RegistroStatsDto,
} from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy.ts";
import { formatDateTime } from "../../../lib/format.ts";
import type { WaterfallStep } from "../../charts/types.ts";
import type { SelectOption } from "../../ui/index.ts";

const REGISTROS_PAGE_SIZES = [25, 50, 100];

export interface PaginationSummary {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
    startIndex: number;
    endIndex: number;
    hasPrevious: boolean;
    hasNext: boolean;
    visiblePages: (number | "ellipsis")[];
}

export interface AttributionStatusCounts {
    retained: number;
    new: number;
    disappeared: number;
}

export function getTotalNullReason(market: Market): string {
    return market === "gamerpay" ? copy.registros.nullReasons.gamerpayClosed : copy.registros.nullReasons.missingTotal;
}

export function pageSizeOptions(current: number): number[] {
    return [...new Set([...REGISTROS_PAGE_SIZES, current])].sort((a, b) => a - b);
}

export function computePagination(page: number, pageSize: number, totalCount: number): PaginationSummary {
    const safePage = Math.max(1, Math.floor(page));
    const safePageSize = Math.max(1, Math.floor(pageSize));
    const safeTotal = Math.max(0, Math.floor(totalCount));
    const totalPages = Math.max(1, Math.ceil(safeTotal / safePageSize));
    const startIndex = safeTotal === 0 || safePage > totalPages ? 0 : (safePage - 1) * safePageSize + 1;
    const endIndex = startIndex === 0 ? 0 : Math.min(safeTotal, safePage * safePageSize);

    const visiblePages: (number | "ellipsis")[] = [];
    if (totalPages <= 7) {
        for (let i = 1; i <= totalPages; i++) visiblePages.push(i);
    } else {
        visiblePages.push(1);
        const left = Math.max(2, safePage - 1);
        const right = Math.min(totalPages - 1, safePage + 1);
        if (left > 2) visiblePages.push("ellipsis");
        for (let i = left; i <= right; i++) visiblePages.push(i);
        if (right < totalPages - 1) visiblePages.push("ellipsis");
        visiblePages.push(totalPages);
    }

    return {
        page: safePage,
        pageSize: safePageSize,
        totalCount: safeTotal,
        totalPages,
        startIndex,
        endIndex,
        hasPrevious: safePage > 1,
        hasNext: safePage < totalPages,
        visiblePages,
    };
}

export function buildCompareOptions(
    registros: readonly RegistroStatsDto[],
    currentRegistroId: number,
    currentBaseline: RegistroPointDto | null,
    isExplicitCompare: boolean,
): SelectOption[] {
    const autoLabel =
        !isExplicitCompare && currentBaseline
            ? copy.registros.detail.compareAutoOptionWithDate(
                  currentBaseline.registroId,
                  formatDateTime(currentBaseline.date),
              )
            : copy.registros.detail.compareAutoOption;

    const options: SelectOption[] = [{ value: "", label: autoLabel }];
    const seen = new Set<number>([currentRegistroId]);

    for (const entry of registros) {
        const id = entry.registro.registroId;
        if (seen.has(id)) continue;
        seen.add(id);
        options.push({
            value: String(id),
            label: `#${id} · ${formatDateTime(entry.registro.date)}`,
        });
    }

    if (currentBaseline && !seen.has(currentBaseline.registroId)) {
        options.push({
            value: String(currentBaseline.registroId),
            label: `#${currentBaseline.registroId} · ${formatDateTime(currentBaseline.date)}`,
        });
    }

    return options;
}

function roundCents(value: number): number {
    return Math.round(value * 100) / 100;
}

export function buildAttributionWaterfallSteps(
    detail: RegistroDetailDto,
    attribution: AttributionDto,
    market: Market,
    maxItemSteps = 5,
): WaterfallStep[] {
    if (!attribution.baseline) return [];
    const endTotal = detail.totals[market];
    const marketAttr = attribution.markets[market];
    if (endTotal === null || endTotal === undefined || !marketAttr?.totalChange) {
        return [];
    }

    const startTotal = roundCents(endTotal - marketAttr.totalChange.absolute);
    const nonZeroContributors = attribution.items
        .map(item => ({
            itemId: item.itemId,
            name: item.name,
            value: item.markets[market]?.value ?? null,
        }))
        .filter((entry): entry is { itemId: number; name: string; value: number } => {
            return entry.value !== null && entry.value !== 0;
        })
        .sort((left, right) => {
            const diff = Math.abs(right.value) - Math.abs(left.value);
            if (diff !== 0) return diff;
            return left.itemId - right.itemId;
        });

    const topContributors = nonZeroContributors.slice(0, maxItemSteps);
    const restContributors = nonZeroContributors.slice(maxItemSteps);
    const restSum = roundCents(restContributors.reduce((sum, entry) => sum + entry.value, 0));

    const steps: WaterfallStep[] = [
        {
            id: `start-${attribution.baseline.registroId}`,
            label: copy.registros.detail.waterfallStart(attribution.baseline.registroId),
            value: startTotal,
            kind: "start",
        },
    ];

    for (const contributor of topContributors) {
        steps.push({
            id: `item-${contributor.itemId}`,
            label: contributor.name,
            value: contributor.value,
            kind: "delta",
            isApproximation: true,
        });
    }

    if (restContributors.length > 0 && restSum !== 0) {
        steps.push({
            id: "other-items",
            label: copy.registros.detail.waterfallOther(restContributors.length),
            value: restSum,
            kind: "delta",
            isApproximation: true,
        });
    }

    if (marketAttr.residual !== null) {
        steps.push({
            id: "residual",
            label: copy.registros.detail.waterfallResidual,
            value: marketAttr.residual,
            kind: "residual",
            isApproximation: true,
        });
    }

    steps.push({
        id: `end-${detail.registro.registroId}`,
        label: copy.registros.detail.waterfallEnd(detail.registro.registroId),
        value: endTotal,
        kind: "total",
    });

    return steps;
}

export function rankItemsByLargestValue<T extends { markets: MarketMap<{ value: number | null } | null> }>(
    items: readonly T[],
    markets: readonly Market[],
): T[] {
    const score = (item: T) => {
        const values = markets.flatMap(market => {
            const value = item.markets[market]?.value;
            return value === null || value === undefined ? [] : [Math.abs(value)];
        });
        return values.length > 0 ? Math.max(...values) : -1;
    };
    return [...items].sort((left, right) => score(right) - score(left));
}

export function summarizeAttributionStatuses(items: readonly AttributionItemDto[]): AttributionStatusCounts {
    const counts: AttributionStatusCounts = { retained: 0, new: 0, disappeared: 0 };
    for (const item of items) {
        counts[item.status] += 1;
    }
    return counts;
}
