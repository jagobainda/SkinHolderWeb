import { useMemo, useState } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import { BarChart, ParetoChart } from "../../charts/index.ts";
import {
    ApproxIndicator,
    DataTable,
    FilterBar,
    Kpi,
    MarketLabel,
    SectionHeader,
    SegmentedControl,
    Value,
    type DataTableColumn,
    type FilterValues,
} from "../../ui/index.ts";
import type {
    CompositionDto,
    CompositionGroupDto,
    Market,
    MarketCompositionDto,
    MarketFilter,
} from "../../../lib/api/types.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { copy } from "../../../lib/copy.ts";
import { buildPageHref, type Range } from "../../../lib/filters.ts";
import { getOrderedMarkets } from "../../../lib/markets.ts";
import { missingPriceReason, resolveDetailMarket } from "../markets/shared.ts";
import { MarketPicker, NoRegistrosState, RegistroRef, RequestState } from "../markets/SharedBlocks.tsx";
import {
    buildConcentrationRows,
    buildGroupBars,
    buildParetoItems,
    describeHhi,
    GROUP_DIMENSIONS,
    groupLabel,
    hhiSentence,
    orderGroups,
    type ConcentrationRow,
    type GroupDimension,
    type GroupMetric,
} from "./composition-data.ts";

export type CompositionFilterQuery = { market: MarketFilter; range: Range };

export interface CompositionSectionProps {
    initialComposition: CompositionDto | null;
    initialQuery: CompositionFilterQuery;
    initialError?: string | null;
}

const text = copy.composition;
const approxShort = copy.common.approxShort;

const METRIC_OPTIONS = (["value", "units", "items"] as const).map(metric => ({
    value: metric,
    label: text.groups.metrics[metric],
}));

const concentrationColumns: DataTableColumn<ConcentrationRow>[] = [
    {
        key: "market",
        header: text.concentration.columns.market,
        render: row => <MarketLabel market={row.market} />,
    },
    ...(["top1", "top5", "top10"] as const).map<DataTableColumn<ConcentrationRow>>(key => ({
        key,
        header: `${text.concentration.columns[key]} ${approxShort}`,
        numeric: true,
        render: row => (
            <Value value={row[`${key}Percent`]} format="points" nullReason={text.concentration.noValuedHoldings} />
        ),
    })),
    {
        key: "hhi",
        header: `${text.concentration.columns.hhi} ${approxShort}`,
        numeric: true,
        emphasis: true,
        render: row => <Value value={row.hhi} format="hhi" nullReason={text.concentration.noValuedHoldings} />,
    },
    {
        key: "equivalent",
        header: text.concentration.columns.equivalent,
        numeric: true,
        render: row => (
            <Value
                value={describeHhi(row.hhi)?.equivalentItems}
                format="ratio"
                nullReason={text.concentration.noValuedHoldings}
            />
        ),
    },
];

function groupColumns(dimension: GroupDimension, market: Market): DataTableColumn<CompositionGroupDto>[] {
    return [
        {
            key: "group",
            header: text.groups.columns.group,
            render: row => groupLabel(dimension, row.group),
        },
        {
            key: "items",
            header: text.groups.columns.items,
            numeric: true,
            render: row => <Value value={row.items} format="integer" />,
        },
        {
            key: "units",
            header: text.groups.columns.units,
            numeric: true,
            render: row => <Value value={row.units} format="integer" />,
        },
        {
            key: "value",
            header: `${text.groups.columns.value} ${approxShort}`,
            numeric: true,
            emphasis: true,
            render: row => (
                <Value
                    value={row.value}
                    format="money"
                    nullReason={market === "gamerpay" ? missingPriceReason(market) : text.groups.noValue}
                />
            ),
        },
    ];
}

function GroupDistribution({
    dimension,
    market,
    groups,
    metric,
}: {
    dimension: GroupDimension;
    market: Market;
    groups: readonly CompositionGroupDto[];
    metric: GroupMetric;
}) {
    const info = text.dimensions[dimension];
    const bars = useMemo(() => buildGroupBars(groups, dimension, metric), [groups, dimension, metric]);
    const rows = useMemo(() => orderGroups(groups, dimension, metric), [groups, dimension, metric]);

    return (
        <section className="neu-card" aria-label={info.title}>
            <SectionHeader number={info.number} title={info.title} meta={<MarketLabel market={market} />} />
            <div className="layout-grid gap-y-8">
                <div className="col-span-12 lg:col-span-7">
                    <BarChart
                        title={`${info.title} · ${text.groups.metrics[metric]}`}
                        description={text.groups.chartDescription}
                        status={bars.length > 0 ? "ready" : "empty"}
                        emptyMessage={groups.length > 0 ? text.groups.emptyValueMessage : text.groups.emptyMessage}
                        data={bars}
                        orientation="horizontal"
                        colorMode="single"
                        valuePreset={metric === "value" ? "money" : "integer"}
                        valueAxisLabel={text.groups.metrics[metric]}
                    />
                </div>
                <div className="col-span-12 lg:col-span-5">
                    <DataTable
                        caption={text.groups.tableCaption(info.noun)}
                        columns={groupColumns(dimension, market)}
                        rows={rows}
                        rowKey={row => row.group}
                    />
                </div>
            </div>
        </section>
    );
}

export function CompositionSection({ initialComposition, initialQuery, initialError = null }: CompositionSectionProps) {
    const hydrated = useHydrated();
    const [preferredMarket, setPreferredMarket] = useState<Market | null>(null);
    const [metric, setMetric] = useState<GroupMetric>("value");
    const {
        data: loaded,
        query,
        setQuery,
        status,
        error,
        retry,
    } = useFilteredData<CompositionDto | null, CompositionFilterQuery>(
        "/api/stats/composition",
        initialQuery,
        initialComposition,
    );
    const data = error ? null : loaded;

    function handleFilterChange(patch: Partial<FilterValues>) {
        setQuery(current => ({
            market: (patch.market ?? current.market) as MarketFilter,
            range: (patch.range ?? current.range) as Range,
        }));
    }

    const markets = useMemo(() => (data ? getOrderedMarkets(data.markets) : []), [data]);
    const concentrationRows = useMemo(() => (data ? buildConcentrationRows(data) : []), [data]);
    const detailMarket = resolveDetailMarket(markets, preferredMarket);
    const detail: MarketCompositionDto | undefined = detailMarket ? data?.markets[detailMarket] : undefined;
    const paretoItems = useMemo(() => buildParetoItems(detail?.concentration.pareto ?? []), [detail]);

    const loading = status === "loading";
    const activeError = error?.message ?? (data === null ? initialError : null);
    const registro = data?.registro ?? null;
    const approx = data?.isApproximation ?? false;
    const concentration = detail?.concentration;
    const sentence = hhiSentence(concentration?.hhi ?? null);

    return (
        <div>
            <FilterBar
                values={query}
                showMarket
                showRange
                onChange={hydrated ? handleFilterChange : undefined}
                buildHref={patch => buildPageHref("/composicion", query, patch)}
            />

            <RequestState
                loading={loading}
                error={activeError}
                errorTitle={text.errorTitle}
                onRetry={hydrated ? retry : undefined}
            />

            {data && !registro && (
                <NoRegistrosState
                    fullRange={query.range === "all"}
                    resetHref={buildPageHref("/composicion", query, { range: "all" })}
                    onReset={hydrated ? () => handleFilterChange({ range: "all" }) : undefined}
                />
            )}

            {data && detailMarket && detail && concentration && (
                <div
                    className={`space-y-10 transition-opacity lg:space-y-12 ${loading ? "opacity-60" : "opacity-100"}`}
                >
                    {registro && (
                        <section className="neu-card" aria-label={text.concentration.title}>
                            <SectionHeader
                                number={text.concentration.number}
                                title={text.concentration.title}
                                meta={
                                    <>
                                        <RegistroRef registro={registro} />
                                        {approx && <ApproxIndicator reason={text.approxReason} showText />}
                                    </>
                                }
                            />
                            <div className="mb-6">
                                <MarketPicker
                                    label={text.detailMarketLabel}
                                    markets={markets}
                                    value={detailMarket}
                                    onChange={setPreferredMarket}
                                />
                            </div>
                            <div className="layout-grid gap-y-6">
                                <div className="col-span-12 lg:col-span-6">
                                    <MarketLabel market={detailMarket} />
                                    <Kpi
                                        size="hero"
                                        className="mt-2"
                                        label={text.concentration.hhiLabel}
                                        value={
                                            <Value
                                                value={concentration.hhi}
                                                format="hhi"
                                                nullReason={text.concentration.noValuedHoldings}
                                            />
                                        }
                                        approx={approx && concentration.hhi !== null}
                                        approxReason={text.approxReason}
                                    />
                                    <p className="mt-0 mb-2 text-[18px] leading-snug font-medium text-ink">
                                        {sentence ?? text.concentration.noValuedHoldings}
                                    </p>
                                    <p className="m-0 max-w-prose text-[13px] leading-relaxed text-muted">
                                        {text.concentration.hhiExplanation}
                                    </p>
                                </div>
                                <div className="col-span-12 grid gap-0 lg:col-span-5 lg:col-start-8">
                                    {(["top1", "top5", "top10"] as const).map(key => (
                                        <Kpi
                                            key={key}
                                            label={text.concentration[`${key}Label`]}
                                            value={
                                                <Value
                                                    value={concentration[`${key}Percent`]}
                                                    format="points"
                                                    nullReason={text.concentration.noValuedHoldings}
                                                />
                                            }
                                            approx={approx && concentration[`${key}Percent`] !== null}
                                            approxReason={text.approxReason}
                                        />
                                    ))}
                                </div>
                            </div>
                            {concentrationRows.length > 1 && (
                                <DataTable
                                    className="mt-8"
                                    caption={text.concentration.tableCaption}
                                    columns={concentrationColumns}
                                    rows={concentrationRows}
                                    rowKey={row => row.market}
                                />
                            )}
                        </section>
                    )}

                    {registro && (
                        <section className="neu-card" aria-label={text.pareto.title}>
                            <SectionHeader
                                number={text.pareto.number}
                                title={text.pareto.title}
                                meta={
                                    <>
                                        <MarketLabel market={detailMarket} />
                                        {approx && <ApproxIndicator reason={text.approxReason} showText />}
                                    </>
                                }
                            />
                            <div className="layout-grid">
                                <ParetoChart
                                    className="col-span-12 lg:col-span-9"
                                    title={text.pareto.chartTitle}
                                    description={text.pareto.chartDescription}
                                    status={paretoItems.length > 0 ? "ready" : "empty"}
                                    emptyMessage={text.pareto.emptyMessage}
                                    items={paretoItems}
                                    height={320}
                                />
                            </div>
                        </section>
                    )}

                    <div>
                        <SegmentedControl
                            label={text.groups.metricLabel}
                            options={METRIC_OPTIONS}
                            value={metric}
                            onChange={setMetric}
                        />
                    </div>

                    {GROUP_DIMENSIONS.map(dimension => (
                        <GroupDistribution
                            key={dimension}
                            dimension={dimension}
                            market={detailMarket}
                            groups={detail.groups[dimension]}
                            metric={metric}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
