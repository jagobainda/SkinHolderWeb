import { useMemo, useState } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import { BarChart } from "../../charts/index.ts";
import {
    ApproxIndicator,
    Button,
    DataTable,
    Delta,
    EmptyState,
    FilterBar,
    Kpi,
    MarketLabel,
    SectionHeader,
    Select,
    Value,
    type DataTableColumn,
    type FilterValues,
} from "../../ui/index.ts";
import type { Market, MarketFilter, MarketMoversDto, MoverDto, MoversDto } from "../../../lib/api/types.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { copy } from "../../../lib/copy.ts";
import { buildPageHref, type Period } from "../../../lib/filters.ts";
import { formatDate, formatInteger } from "../../../lib/format.ts";
import { getOrderedMarkets } from "../../../lib/markets.ts";
import { resolveDetailMarket } from "../markets/shared.ts";
import { ItemLink, MarketPicker, NoRegistrosState, RegistroRef, RequestState } from "../markets/SharedBlocks.tsx";
import {
    buildMoverBars,
    getLimitOptions,
    getMoverList,
    hasMovers,
    type MoverDirection,
    type MoverMetric,
} from "./movers-data.ts";

export type MoversFilterQuery = { market: MarketFilter; period: Period; limit: number };

export interface MoversSectionProps {
    initialMovers: MoversDto;
    initialQuery: MoversFilterQuery;
}

type RankedMover = MoverDto & { rank: number };

const text = copy.movers;
const approxShort = copy.common.approxShort;

const moverColumns: DataTableColumn<RankedMover>[] = [
    {
        key: "rank",
        header: text.columns.rank,
        numeric: true,
        sortable: true,
        sortValue: row => row.rank,
        render: row => formatInteger(row.rank),
    },
    {
        key: "item",
        header: text.columns.item,
        render: row => <ItemLink itemId={row.itemId} name={row.name} />,
    },
    {
        key: "quantity",
        header: text.columns.quantity,
        numeric: true,
        sortable: true,
        sortValue: row => row.quantity,
        render: row => <Value value={row.quantity} format="integer" />,
    },
    {
        key: "percent",
        header: text.columns.percent,
        numeric: true,
        sortable: true,
        sortValue: row => row.change.percent,
        render: row => <Delta value={row.change.percent} kind="points" nullReason={text.zeroBase} />,
    },
    {
        key: "value",
        header: `${text.columns.value} ${approxShort}`,
        numeric: true,
        emphasis: true,
        sortable: true,
        sortValue: row => row.change.absolute,
        render: row => <Delta value={row.change.absolute} kind="money" />,
    },
];

function MoverTable({
    dto,
    metric,
    direction,
}: {
    dto: MarketMoversDto;
    metric: MoverMetric;
    direction: MoverDirection;
}) {
    const rows = getMoverList(dto, metric, direction).map((mover, index) => ({ ...mover, rank: index + 1 }));
    return (
        <div>
            <h3 className="mt-0 mb-3 text-[12px] font-bold tracking-[0.03em] text-muted uppercase">
                {text[direction]}
            </h3>
            <DataTable
                caption={text.tableCaption(text[direction], text.captionMetric[metric])}
                columns={moverColumns}
                rows={rows}
                rowKey={row => String(row.itemId)}
                emptyState={<EmptyState description={text.emptyList[direction]} />}
            />
        </div>
    );
}

function MoverRanking({ dto, market, metric }: { dto: MarketMoversDto; market: Market; metric: MoverMetric }) {
    const bars = useMemo(() => buildMoverBars(dto, metric), [dto, metric]);
    const section = text[metric];

    if (!hasMovers(dto)) {
        return <EmptyState description={market === "gamerpay" ? text.gamerpayEmpty : text.emptyChart} />;
    }

    return (
        <div className="swiss-grid gap-y-10">
            <div className="col-span-12 lg:col-span-5">
                <BarChart
                    title={section.chartTitle}
                    description={section.chartDescription}
                    data={bars}
                    orientation="horizontal"
                    colorMode="polarity"
                    valuePreset={metric === "percent" ? "signedPercent" : "signedMoney"}
                    valueAxisLabel={section.valueAxis}
                />
                <p className="mt-3 mb-0 text-[12px] text-muted">{text.chartCapNote}</p>
            </div>
            <div className="col-span-12 space-y-8 lg:col-span-7">
                <MoverTable dto={dto} metric={metric} direction="risers" />
                <MoverTable dto={dto} metric={metric} direction="fallers" />
            </div>
        </div>
    );
}

export function MoversSection({ initialMovers, initialQuery }: MoversSectionProps) {
    const hydrated = useHydrated();
    const [preferredMarket, setPreferredMarket] = useState<Market | null>(null);
    const { data, query, setQuery, status, error, retry } = useFilteredData<MoversDto, MoversFilterQuery>(
        "/api/stats/movers",
        initialQuery,
        initialMovers,
    );

    function handleFilterChange(patch: Partial<FilterValues & { limit: number }>) {
        setQuery(current => ({
            market: (patch.market ?? current.market) as MarketFilter,
            period: (patch.period ?? current.period) as Period,
            limit: patch.limit ?? current.limit,
        }));
    }

    const markets = useMemo(() => getOrderedMarkets(data.markets), [data]);
    const detailMarket = resolveDetailMarket(markets, preferredMarket);
    const detail = detailMarket ? data.markets[detailMarket] : undefined;
    const loading = status === "loading";
    const { registro, baseline } = data;

    return (
        <div>
            <div className="mb-8 flex flex-wrap items-end gap-x-6 gap-y-4 border-b border-rule pb-5">
                <FilterBar
                    className="mb-0! border-b-0! pb-0!"
                    values={query}
                    showMarket
                    showRange={false}
                    showPeriod
                    onChange={hydrated ? handleFilterChange : undefined}
                    buildHref={patch => buildPageHref("/movimientos", query, patch)}
                />
                <form method="get" action="/movimientos" className="flex items-end gap-3">
                    <input type="hidden" name="market" value={query.market} />
                    <input type="hidden" name="period" value={query.period} />
                    <Select
                        label={text.limitLabel}
                        name="limit"
                        options={getLimitOptions(query.limit).map(limit => ({
                            value: String(limit),
                            label: String(limit),
                        }))}
                        value={String(query.limit)}
                        onChange={event => handleFilterChange({ limit: Number(event.target.value) })}
                    />
                    {!hydrated && (
                        <Button type="submit" variant="secondary" size="sm">
                            {text.limitApply}
                        </Button>
                    )}
                </form>
            </div>

            <RequestState
                loading={loading}
                error={error?.message ?? null}
                errorTitle={text.errorTitle}
                onRetry={hydrated ? retry : undefined}
            />

            {!error && !registro && <NoRegistrosState fullRange resetHref="/movimientos" />}

            {!error && registro && (
                <div className={`space-y-14 transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}>
                    <section aria-label={text.reference.title}>
                        <SectionHeader
                            number={text.reference.number}
                            title={text.reference.title}
                            meta={data.isApproximation && <ApproxIndicator reason={text.approxReason} showText />}
                        />
                        <div className="swiss-grid gap-y-2">
                            <div className="col-span-12 md:col-span-4">
                                <Kpi
                                    label={text.reference.currentLabel}
                                    value={formatDate(registro.date)}
                                    note={<RegistroRef registro={registro} />}
                                />
                            </div>
                            <div className="col-span-12 md:col-span-4">
                                <Kpi
                                    label={text.reference.baselineLabel}
                                    value={
                                        baseline ? (
                                            formatDate(baseline.date)
                                        ) : (
                                            <Value
                                                value={null}
                                                format="date"
                                                nullReason={text.reference.noBaselineReason}
                                            />
                                        )
                                    }
                                    note={baseline && <RegistroRef registro={baseline} />}
                                />
                            </div>
                            <div className="col-span-12 md:col-span-4">
                                <Kpi
                                    label={text.reference.periodLabel}
                                    value={copy.common.filters.periods[data.period]}
                                    note={text.reference.requirement}
                                />
                            </div>
                        </div>
                        {!baseline && (
                            <EmptyState
                                className="mt-6"
                                title={text.reference.noBaselineTitle}
                                description={text.reference.noBaselineDescription}
                            />
                        )}
                    </section>

                    {baseline && detailMarket && detail && (
                        <>
                            {(["percent", "value"] as const).map(metric => (
                                <section key={metric} aria-label={text[metric].title}>
                                    <SectionHeader
                                        number={text[metric].number}
                                        title={text[metric].title}
                                        meta={
                                            <>
                                                <MarketLabel market={detailMarket} />
                                                {metric === "value" && data.isApproximation && (
                                                    <ApproxIndicator reason={text.approxReason} />
                                                )}
                                            </>
                                        }
                                    />
                                    {metric === "percent" && (
                                        <div className="mb-6">
                                            <MarketPicker
                                                label={text.detailMarketLabel}
                                                markets={markets}
                                                value={detailMarket}
                                                onChange={setPreferredMarket}
                                            />
                                        </div>
                                    )}
                                    <MoverRanking dto={detail} market={detailMarket} metric={metric} />
                                </section>
                            ))}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
