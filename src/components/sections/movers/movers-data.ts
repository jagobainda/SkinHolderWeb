import { CHART_TOKENS, type BarDatum } from "../../charts/index.ts";
import type { MarketMoversDto, MoverDto } from "../../../lib/api/types.ts";
import { formatSignedMoney, formatSignedPoints } from "../../../lib/format.ts";

export type MoverMetric = "percent" | "value";
export type MoverDirection = "risers" | "fallers";

export const CHART_CAP = 10;
export const LIMIT_OPTIONS: readonly number[] = [5, 10, 25, 50];

const LIST_KEY: Record<MoverMetric, Record<MoverDirection, keyof MarketMoversDto>> = {
    percent: { risers: "risersByPercent", fallers: "fallersByPercent" },
    value: { risers: "risersByValue", fallers: "fallersByValue" },
};

export function getMoverList(dto: MarketMoversDto, metric: MoverMetric, direction: MoverDirection): MoverDto[] {
    return dto[LIST_KEY[metric][direction]];
}

export function hasMovers(dto: MarketMoversDto): boolean {
    return Object.values(dto).some(list => list.length > 0);
}

export function buildMoverBars(dto: MarketMoversDto, metric: MoverMetric, cap = CHART_CAP): BarDatum[] {
    const risers = getMoverList(dto, metric, "risers").slice(0, cap);
    const fallers = getMoverList(dto, metric, "fallers").slice(0, cap).reverse();
    return [...risers, ...fallers].flatMap(mover => {
        const { absolute, percent } = mover.change;
        const value = metric === "percent" ? percent : absolute;
        if (value === null) return [];
        return [
            {
                id: String(mover.itemId),
                label: mover.name,
                value,
                secondaryValue: metric === "percent" ? formatSignedMoney(absolute) : formatSignedPoints(percent),
                colorToken: value > 0 ? CHART_TOKENS.positive : CHART_TOKENS.negative,
            },
        ];
    });
}

export function getLimitOptions(current: number): number[] {
    return [...new Set([...LIMIT_OPTIONS, current])].sort((a, b) => a - b);
}
