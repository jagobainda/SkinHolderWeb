import { copy } from "../../lib/copy/index.ts";
import { SegmentedControl } from "./SegmentedControl.tsx";
import type { SegmentedOption } from "./SegmentedControl.tsx";

export type FilterMarket = "all" | "steam" | "gamerpay" | "csfloat";
export type FilterRange = "30d" | "90d" | "1y" | "ytd" | "all";
export type FilterGranularity = "record" | "day" | "week" | "month";
export type FilterPeriod = "1d" | "7d" | "30d" | "90d" | "1y";

export interface FilterValues {
    market?: FilterMarket;
    range?: FilterRange;
    granularity?: FilterGranularity;
    period?: FilterPeriod;
}

export interface FilterBarProps {
    values: FilterValues;
    showMarket?: boolean;
    showRange?: boolean;
    showGranularity?: boolean;
    showPeriod?: boolean;
    onChange?: (patch: Partial<FilterValues>) => void;
    buildHref?: (patch: Partial<FilterValues>) => string;
    className?: string;
}

const MARKET_OPTIONS: readonly SegmentedOption<FilterMarket>[] = [
    { value: "all", label: copy.common.markets.all },
    { value: "steam", label: copy.common.markets.steam },
    { value: "gamerpay", label: copy.common.markets.gamerpay },
    { value: "csfloat", label: copy.common.markets.csfloat },
];

const RANGE_OPTIONS: readonly SegmentedOption<FilterRange>[] = [
    { value: "30d", label: copy.common.filters.ranges["30d"] },
    { value: "90d", label: copy.common.filters.ranges["90d"] },
    { value: "1y", label: copy.common.filters.ranges["1y"] },
    { value: "ytd", label: copy.common.filters.ranges.ytd },
    { value: "all", label: copy.common.filters.ranges.all },
];

const GRANULARITY_OPTIONS: readonly SegmentedOption<FilterGranularity>[] = [
    { value: "record", label: copy.common.filters.granularities.record },
    { value: "day", label: copy.common.filters.granularities.day },
    { value: "week", label: copy.common.filters.granularities.week },
    { value: "month", label: copy.common.filters.granularities.month },
];

const PERIOD_OPTIONS: readonly SegmentedOption<FilterPeriod>[] = [
    { value: "1d", label: copy.common.filters.periods["1d"] },
    { value: "7d", label: copy.common.filters.periods["7d"] },
    { value: "30d", label: copy.common.filters.periods["30d"] },
    { value: "90d", label: copy.common.filters.periods["90d"] },
    { value: "1y", label: copy.common.filters.periods["1y"] },
];

function StaticFilterGroup<T extends string>({
    label,
    options,
    current,
    getHref,
}: {
    label: string;
    options: readonly SegmentedOption<T>[];
    current: T;
    getHref: (value: T) => string;
}) {
    return (
        <div role="group" aria-label={label} className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-[0.03em] text-muted uppercase">{label}</span>
            <div className="inline-flex flex-wrap border border-rule bg-surface">
                {options.map(option => {
                    const active = option.value === current;
                    return (
                        <a
                            key={option.value}
                            href={getHref(option.value)}
                            aria-current={active ? "true" : undefined}
                            className={`inline-flex min-h-11 items-center px-3.5 py-2 text-[13px] whitespace-nowrap no-underline transition-colors ${
                                active ? "bg-accent font-bold text-on-accent" : "font-medium text-ink hover:bg-paper"
                            }`}
                        >
                            {option.label}
                        </a>
                    );
                })}
            </div>
        </div>
    );
}

export function FilterBar({
    values,
    showMarket = true,
    showRange = true,
    showGranularity = false,
    showPeriod = false,
    onChange,
    buildHref,
    className = "",
}: FilterBarProps) {
    const market = values.market ?? "all";
    const range = values.range ?? "all";
    const granularity = values.granularity ?? "record";
    const period = values.period ?? "7d";
    const useLinks = !onChange && Boolean(buildHref);

    return (
        <section
            aria-label={copy.common.filters.label}
            className={`mb-8 flex flex-wrap items-end gap-x-6 gap-y-4 border-b border-rule pb-5 ${className}`.trim()}
        >
            {showMarket &&
                (useLinks && buildHref ? (
                    <StaticFilterGroup
                        label={copy.common.filters.marketLabel}
                        options={MARKET_OPTIONS}
                        current={market}
                        getHref={next => buildHref({ market: next })}
                    />
                ) : (
                    <SegmentedControl
                        label={copy.common.filters.marketLabel}
                        options={MARKET_OPTIONS}
                        value={market}
                        onChange={next => onChange?.({ market: next })}
                    />
                ))}

            {showRange &&
                (useLinks && buildHref ? (
                    <StaticFilterGroup
                        label={copy.common.filters.rangeLabel}
                        options={RANGE_OPTIONS}
                        current={range}
                        getHref={next => buildHref({ range: next })}
                    />
                ) : (
                    <SegmentedControl
                        label={copy.common.filters.rangeLabel}
                        options={RANGE_OPTIONS}
                        value={range}
                        onChange={next => onChange?.({ range: next })}
                    />
                ))}

            {showGranularity &&
                (useLinks && buildHref ? (
                    <StaticFilterGroup
                        label={copy.common.filters.granularityLabel}
                        options={GRANULARITY_OPTIONS}
                        current={granularity}
                        getHref={next => buildHref({ granularity: next })}
                    />
                ) : (
                    <SegmentedControl
                        label={copy.common.filters.granularityLabel}
                        options={GRANULARITY_OPTIONS}
                        value={granularity}
                        onChange={next => onChange?.({ granularity: next })}
                    />
                ))}

            {showPeriod &&
                (useLinks && buildHref ? (
                    <StaticFilterGroup
                        label={copy.common.filters.periodLabel}
                        options={PERIOD_OPTIONS}
                        current={period}
                        getHref={next => buildHref({ period: next })}
                    />
                ) : (
                    <SegmentedControl
                        label={copy.common.filters.periodLabel}
                        options={PERIOD_OPTIONS}
                        value={period}
                        onChange={next => onChange?.({ period: next })}
                    />
                ))}
        </section>
    );
}
