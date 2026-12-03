import { useMemo, useState } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import { BarChart } from "../../charts/index.ts";
import {
    Button,
    DataTable,
    Delta,
    EmptyState,
    FilterBar,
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
import { formatInteger } from "../../../lib/format.ts";
import { getOrderedMarkets } from "../../../lib/markets.ts";
import { resolveDetailMarket } from "../shared/market.ts";
import { ItemLink, MarketPicker, NoRegistrosState, RequestState } from "../shared/SharedBlocks.tsx";
import { buildMoverBars, getLimitOptions, hasMovers } from "./movers-data.ts";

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
        render: row => (
            <div title={row.name} className="[&_a]:block [&_a]:min-h-11 [&_a]:content-center md:[&_a]:truncate">
                <ItemLink itemId={row.itemId} name={row.name} />
            </div>
        ),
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

function MoverTable({ movers, direction }: { movers: readonly MoverDto[]; direction: "risers" | "fallers" }) {
    const rows = movers.map((mover, index) => ({ ...mover, rank: index + 1 }));
    return (
        <div className="min-w-0">
            <h3 className="eyebrow mt-0 mb-2">{text[direction]}</h3>
            <DataTable
                caption={text.tableCaption(text[direction], text.captionMetric.percent)}
                columns={moverColumns}
                rows={rows}
                rowKey={row => String(row.itemId)}
                emptyState={<EmptyState description={text.emptyList[direction]} />}
                className="md:[&_table]:table-fixed md:[&_td]:py-0 md:[&_td]:text-[13px] md:[&_td:not(:last-child)]:pr-2 md:[&_th:first-child]:w-7 md:[&_th:not(:last-child)]:pr-2 md:[&_th:nth-child(3)]:w-20 md:[&_th:nth-child(4)]:w-20 md:[&_th:nth-child(5)]:w-22"
            />
        </div>
    );
}

function MoverRanking({ dto, market }: { dto: MarketMoversDto; market: Market }) {
    const bars = useMemo(() => buildMoverBars(dto), [dto]);

    if (!hasMovers(dto)) {
        return <EmptyState description={market === "gamerpay" ? text.gamerpayEmpty : text.emptyChart} />;
    }

    return (
        <div className="grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
            <BarChart
                className="min-w-0 md:col-span-2 xl:col-span-1"
                title={text.percent.chartTitle}
                description={text.percent.chartDescription}
                data={bars}
                orientation="horizontal"
                colorMode="polarity"
                valuePreset="signedPercent"
                valueAxisLabel={text.percent.valueAxis}
            />
            <MoverTable movers={dto.risersByPercent} direction="risers" />
            <MoverTable movers={dto.fallersByPercent} direction="fallers" />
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
        <div className="flex min-w-0 flex-col xl:min-h-0 xl:flex-1">
            <div className="mb-4 flex shrink-0 flex-wrap items-end gap-x-6 gap-y-4">
                <FilterBar
                    className="mb-0!"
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
                <section
                    className={`neu-card min-w-0 transition-opacity xl:min-h-0 xl:flex-1 ${loading ? "opacity-60" : "opacity-100"}`}
                    aria-label={text.percent.title}
                >
                    <SectionHeader
                        className="mb-4!"
                        number="01"
                        title={text.percent.title}
                        meta={
                            baseline &&
                            detailMarket &&
                            (markets.length > 1 ? (
                                <MarketPicker
                                    label={text.detailMarketLabel}
                                    markets={markets}
                                    value={detailMarket}
                                    onChange={setPreferredMarket}
                                />
                            ) : (
                                <MarketLabel market={detailMarket} />
                            ))
                        }
                    />
                    {!baseline ? (
                        <EmptyState
                            title={text.reference.noBaselineTitle}
                            description={text.reference.noBaselineDescription}
                        />
                    ) : (
                        detailMarket && detail && <MoverRanking dto={detail} market={detailMarket} />
                    )}
                </section>
            )}
        </div>
    );
}
