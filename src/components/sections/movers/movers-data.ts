import type { BarDatum } from "../../charts/index.ts";
import type { MarketMoversDto } from "../../../lib/api/types.ts";
import { formatSignedMoney } from "../../../lib/format.ts";

const CHART_CAP = 5;
export const MAX_MOVERS_LIMIT = 10;

export function hasMovers(dto: MarketMoversDto): boolean {
    return dto.risersByPercent.length > 0 || dto.fallersByPercent.length > 0;
}

export function buildMoverBars(dto: MarketMoversDto, cap = CHART_CAP): BarDatum[] {
    const risers = dto.risersByPercent.slice(0, cap);
    const fallers = dto.fallersByPercent.slice(0, cap).reverse();
    return [...risers, ...fallers].flatMap(mover => {
        const { absolute, percent } = mover.change;
        if (percent === null) return [];
        return [
            {
                id: String(mover.itemId),
                label: mover.name,
                value: percent,
                secondaryValue: formatSignedMoney(absolute),
            },
        ];
    });
}

export function getLimitOptions(current: number): number[] {
    return [...new Set([5, MAX_MOVERS_LIMIT, Math.min(current, MAX_MOVERS_LIMIT)])].sort((a, b) => a - b);
}
