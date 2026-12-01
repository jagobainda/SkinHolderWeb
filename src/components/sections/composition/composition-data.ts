import type { BarDatum, ParetoItemInput } from "../../charts/index.ts";
import type {
    CompositionDto,
    CompositionGroupDto,
    ConcentrationDto,
    Market,
    MarketCompositionDto,
    ParetoPointDto,
} from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy/index.ts";
import { formatHhi, formatRatio } from "../../../lib/format.ts";
import { getOrderedMarkets } from "../markets/shared.ts";

export type GroupDimension = keyof MarketCompositionDto["groups"];
export type GroupMetric = "value" | "units" | "items";
export type HhiLevel = "low" | "moderate" | "high";
export type ConcentrationRow = ConcentrationDto & { market: Market };

export const GROUP_DIMENSIONS: readonly GroupDimension[] = ["type", "wear", "statTrak", "souvenir", "weapon"];
export const HHI_MODERATE_FROM = 0.15;
export const HHI_HIGH_ABOVE = 0.25;

const WEAR_ORDER = ["FN", "MW", "FT", "WW", "BS", "none"];

export function groupLabel(dimension: GroupDimension, group: string): string {
    const labels: Partial<Record<string, string>> = copy.composition.groupLabels[dimension];
    return labels[group] ?? group;
}

export function orderGroups(
    groups: readonly CompositionGroupDto[],
    dimension: GroupDimension,
    metric: GroupMetric,
): CompositionGroupDto[] {
    if (dimension === "wear") {
        return [...groups].sort((a, b) => WEAR_ORDER.indexOf(a.group) - WEAR_ORDER.indexOf(b.group));
    }
    return [...groups].sort((a, b) => (b[metric] ?? -Infinity) - (a[metric] ?? -Infinity));
}

export function buildGroupBars(
    groups: readonly CompositionGroupDto[],
    dimension: GroupDimension,
    metric: GroupMetric,
): BarDatum[] {
    return orderGroups(groups, dimension, metric).flatMap(group => {
        const value = group[metric];
        return value === null ? [] : [{ id: group.group, label: groupLabel(dimension, group.group), value }];
    });
}

export function buildParetoItems(pareto: readonly ParetoPointDto[]): ParetoItemInput[] {
    return pareto
        .filter(point => point.items > 0)
        .map(point => ({
            id: String(point.items),
            label: copy.composition.pareto.topLabel(point.items),
            cumulativePercent: point.cumulativePercent,
        }));
}

export function describeHhi(hhi: number | null): { level: HhiLevel; equivalentItems: number } | null {
    if (hhi === null || hhi <= 0) return null;
    const level = hhi < HHI_MODERATE_FROM ? "low" : hhi <= HHI_HIGH_ABOVE ? "moderate" : "high";
    return { level, equivalentItems: 1 / hhi };
}

export function hhiSentence(hhi: number | null): string | null {
    const description = describeHhi(hhi);
    if (!description) return null;
    const text = copy.composition.concentration;
    return text.hhiSentence(
        formatHhi(hhi),
        text.levels[description.level],
        formatRatio(description.equivalentItems, 1),
    );
}

export function buildConcentrationRows(dto: CompositionDto): ConcentrationRow[] {
    return getOrderedMarkets(dto.markets).map(market => ({
        market,
        ...(dto.markets[market] as MarketCompositionDto).concentration,
    }));
}
