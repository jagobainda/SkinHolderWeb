import { useMemo, useState } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import type { ItemHistoryDto, ItemSnapshotDto, Market, MarketFilter } from "../../../lib/api/types.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { copy } from "../../../lib/copy.ts";
import { buildPageHref, type Range } from "../../../lib/filters.ts";
import { formatDate, formatDateTime, formatInteger, formatMoney } from "../../../lib/format.ts";
import { getVisibleMarkets } from "../../../lib/markets.ts";
import { LineChart } from "../../charts/index.ts";
import {
    ApproxIndicator,
    Button,
    DataTable,
    EmptyState,
    ErrorState,
    FilterBar,
    Kpi,
    MarketLabel,
    SectionHeader,
    Value,
    type DataTableColumn,
    type FilterValues,
} from "../../ui/index.ts";
import {
    buildItemPriceAnnotations,
    buildItemPriceReferenceLines,
    buildItemPriceSeries,
    buildItemValueReferenceLines,
    buildItemValueSeries,
    computeHistoryMarketStats,
    sortHistoryDescending,
    type ItemHoldingContext,
    type ItemMarketSummary,
} from "./mappers.ts";

export interface ItemDetailSectionProps {
    initialData: ItemHistoryDto;
    holdingContext: ItemHoldingContext | null;
    holdingUnavailable: boolean;
    initialMarket: MarketFilter;
    initialRange: Range;
}

type ItemHistoryFilterQuery = {
    market: MarketFilter;
    range: Range;
};

const INITIAL_HISTORY_ROWS = 12;

function getHistoryNullReason(market: Market): string {
    return market === "gamerpay"
        ? copy.items.nullReasons.gamerpayNoPrice
        : copy.items.nullReasons.noPriceInLastRegistro;
}

export function ItemDetailSection({
    initialData,
    holdingContext,
    holdingUnavailable,
    initialMarket,
    initialRange,
}: ItemDetailSectionProps) {
    const hydrated = useHydrated();
    const [showAllHistory, setShowAllHistory] = useState(false);
    const missingHoldingReason = holdingUnavailable
        ? copy.items.nullReasons.holdingUnavailable
        : copy.items.nullReasons.notHeld;

    const { data, query, setQuery, status, error, retry } = useFilteredData<ItemHistoryDto, ItemHistoryFilterQuery>(
        `/api/stats/items/${initialData.itemId}/history`,
        { market: initialMarket, range: initialRange },
        initialData,
    );

    const visibleMarkets = useMemo(() => getVisibleMarkets(query.market), [query.market]);
    const marketStats = useMemo(
        () => computeHistoryMarketStats(data.history, visibleMarkets, holdingContext),
        [data.history, visibleMarkets, holdingContext],
    );
    const priceSeries = useMemo(
        () => buildItemPriceSeries(data.history, visibleMarkets),
        [data.history, visibleMarkets],
    );
    const valueSeries = useMemo(
        () => buildItemValueSeries(data.history, visibleMarkets),
        [data.history, visibleMarkets],
    );
    const priceReferenceLines = useMemo(
        () => buildItemPriceReferenceLines(holdingContext, query.market),
        [holdingContext, query.market],
    );
    const valueReferenceLines = useMemo(() => buildItemValueReferenceLines(holdingContext), [holdingContext]);
    const priceAnnotations = useMemo(
        () => buildItemPriceAnnotations(marketStats, query.market),
        [marketStats, query.market],
    );
    const descendingHistory = useMemo(() => sortHistoryDescending(data.history), [data.history]);

    const handleFilterChange = (patch: Partial<FilterValues>) => {
        setQuery({
            market: (patch.market ?? query.market) as MarketFilter,
            range: (patch.range ?? query.range) as Range,
        });
    };

    const marketSummaryColumns = useMemo<DataTableColumn<ItemMarketSummary>[]>(
        () => [
            {
                key: "market",
                header: copy.items.detail.colMarket,
                render: row => <MarketLabel market={row.market} />,
            },
            {
                key: "lastPrice",
                header: copy.items.detail.colLastPrice,
                numeric: true,
                render: row =>
                    row.lastPrice ? (
                        <div className="flex flex-col items-end gap-0.5">
                            <Value value={row.lastPrice.value} format="money" />
                            <a
                                href={`/registros/${row.lastPrice.registro.registroId}`}
                                className="tnum text-[11px] text-muted no-underline hover:text-accent"
                            >
                                {formatDate(row.lastPrice.registro.date)}
                            </a>
                        </div>
                    ) : (
                        <Value value={null} format="money" nullReason={copy.items.nullReasons.noObservationsInRange} />
                    ),
            },
            {
                key: "lastValue",
                header: copy.items.detail.colLastValue,
                numeric: true,
                render: row =>
                    row.lastValue ? (
                        <div className="flex flex-col items-end gap-0.5">
                            <Value value={row.lastValue.value} format="money" />
                            <a
                                href={`/registros/${row.lastValue.registro.registroId}`}
                                className="tnum text-[11px] text-muted no-underline hover:text-accent"
                            >
                                {formatDate(row.lastValue.registro.date)}
                            </a>
                        </div>
                    ) : (
                        <Value value={null} format="money" nullReason={copy.items.nullReasons.noObservationsInRange} />
                    ),
            },
            {
                key: "maximumPrice",
                header: copy.items.detail.colMaxPrice,
                numeric: true,
                render: row =>
                    row.maximumPrice ? (
                        <div className="flex flex-col items-end gap-0.5">
                            <Value value={row.maximumPrice.value} format="money" />
                            <a
                                href={`/registros/${row.maximumPrice.registro.registroId}`}
                                className="tnum text-[11px] text-muted no-underline hover:text-accent"
                            >
                                {formatDate(row.maximumPrice.registro.date)}
                            </a>
                        </div>
                    ) : (
                        <Value value={null} format="money" nullReason={copy.items.nullReasons.noObservationsInRange} />
                    ),
            },
            {
                key: "minimumPrice",
                header: copy.items.detail.colMinPrice,
                numeric: true,
                render: row =>
                    row.minimumPrice ? (
                        <div className="flex flex-col items-end gap-0.5">
                            <Value value={row.minimumPrice.value} format="money" />
                            <a
                                href={`/registros/${row.minimumPrice.registro.registroId}`}
                                className="tnum text-[11px] text-muted no-underline hover:text-accent"
                            >
                                {formatDate(row.minimumPrice.registro.date)}
                            </a>
                        </div>
                    ) : (
                        <Value value={null} format="money" nullReason={copy.items.nullReasons.noObservationsInRange} />
                    ),
            },
            {
                key: "breakEven",
                header: copy.items.detail.colBreakEven,
                numeric: true,
                render: row => (
                    <Value
                        value={row.breakEven}
                        format="money"
                        nullReason={
                            row.market === "gamerpay"
                                ? copy.items.nullReasons.gamerpayClosed
                                : holdingContext === null
                                  ? missingHoldingReason
                                  : copy.items.nullReasons.noBreakEven
                        }
                    />
                ),
            },
        ],
        [holdingContext, missingHoldingReason],
    );

    const historyColumns = useMemo<DataTableColumn<ItemSnapshotDto>[]>(() => {
        const cols: DataTableColumn<ItemSnapshotDto>[] = [
            {
                key: "date",
                header: copy.items.detail.colRegistro,
                sortable: true,
                sortValue: row => Date.parse(row.registro.date),
                render: row => (
                    <div className="flex flex-col gap-0.5">
                        <a
                            href={`/registros/${row.registro.registroId}`}
                            className="tnum font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:text-accent"
                        >
                            {formatDateTime(row.registro.date)}
                        </a>
                        <span className="tnum text-[11px] text-muted">#{row.registro.registroId}</span>
                    </div>
                ),
            },
        ];

        for (const market of visibleMarkets) {
            const marketName = copy.common.markets[market];
            cols.push({
                key: `${market}-price`,
                header: copy.items.detail.colUnitPrice(marketName),
                numeric: true,
                sortable: true,
                sortValue: row => row.markets[market]?.price ?? null,
                render: row => (
                    <Value
                        value={row.markets[market]?.price ?? null}
                        format="money"
                        nullReason={getHistoryNullReason(market)}
                    />
                ),
            });
            cols.push({
                key: `${market}-value`,
                header: copy.items.detail.colEstimatedValue(marketName),
                numeric: true,
                sortable: true,
                sortValue: row => row.markets[market]?.value ?? null,
                render: row => (
                    <Value
                        value={row.markets[market]?.value ?? null}
                        format="money"
                        nullReason={getHistoryNullReason(market)}
                    />
                ),
            });
        }

        return cols;
    }, [visibleMarkets]);

    const chartStatus = status === "loading" ? "loading" : "ready";

    return (
        <div>
            <FilterBar
                values={{ market: query.market, range: query.range }}
                showMarket
                showRange
                onChange={hydrated ? handleFilterChange : undefined}
                buildHref={hydrated ? undefined : patch => buildPageHref(`/items/${initialData.itemId}`, query, patch)}
            />

            {error && (
                <ErrorState
                    title={copy.common.errorDefaultTitle}
                    description={error.message}
                    onRetry={retry}
                    className="mb-8"
                />
            )}

            {!error && (
                <div
                    aria-busy={status === "loading" ? "true" : undefined}
                    className={
                        status === "loading"
                            ? "opacity-60 transition-opacity duration-150 motion-reduce:transition-none"
                            : ""
                    }
                >
                    {status === "loading" && (
                        <p role="status" className="sr-only">
                            {copy.common.loading}
                        </p>
                    )}

                    <section className="neu-card mb-10">
                        <SectionHeader
                            number="01"
                            title={copy.items.detail.sectionPosition}
                            meta={
                                data.isApproximation ? (
                                    <ApproxIndicator reason={copy.items.detail.valueChartDescription} showText />
                                ) : undefined
                            }
                        />

                        <div className="layout-grid mb-6 gap-y-5">
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <Kpi
                                    label={copy.items.detail.kpiQuantity}
                                    value={formatInteger(data.quantity)}
                                    note={data.quantity === 0 ? copy.items.detail.soldNote : undefined}
                                />
                            </div>
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <Kpi
                                    label={copy.items.detail.kpiAveragePurchasePrice}
                                    value={
                                        <Value
                                            value={holdingContext?.averagePurchasePrice ?? null}
                                            format="money"
                                            nullReason={missingHoldingReason}
                                        />
                                    }
                                />
                            </div>
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <Kpi
                                    label={copy.items.detail.kpiInvested}
                                    value={
                                        <Value
                                            value={holdingContext?.invested ?? null}
                                            format="money"
                                            nullReason={missingHoldingReason}
                                        />
                                    }
                                />
                            </div>
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <Kpi
                                    label={copy.items.detail.kpiObservations}
                                    value={formatInteger(data.history.length)}
                                />
                            </div>
                        </div>

                        <DataTable
                            columns={marketSummaryColumns}
                            rows={marketStats}
                            rowKey={row => row.market}
                            caption={copy.items.detail.marketSummaryCaption}
                        />
                    </section>

                    {data.history.length === 0 ? (
                        <EmptyState
                            title={copy.items.detail.emptyHistoryTitle}
                            description={
                                query.range === "all"
                                    ? copy.items.detail.emptyNoPortfolioHistory
                                    : copy.items.detail.emptyHistoryDescription
                            }
                        />
                    ) : (
                        <>
                            <section className="neu-card mb-10">
                                <SectionHeader number="02" title={copy.items.detail.sectionPriceChart} />
                                <LineChart
                                    title={copy.items.detail.priceChartTitle}
                                    description={copy.items.detail.priceChartDescription}
                                    series={priceSeries}
                                    referenceLines={priceReferenceLines}
                                    annotations={priceAnnotations}
                                    valuePreset="money"
                                    formatY={formatMoney}
                                    yAxisLabel={copy.items.detail.priceAxisLabel}
                                    status={chartStatus}
                                    height={320}
                                />
                            </section>

                            <section className="neu-card mb-10">
                                <SectionHeader
                                    number="03"
                                    title={copy.items.detail.sectionValueChart}
                                    meta={<ApproxIndicator reason={copy.items.detail.valueChartDescription} showText />}
                                />
                                {data.quantity === 0 && (
                                    <p className="neu-note mb-4 text-[13px] text-muted">
                                        {copy.items.detail.soldValueNote}
                                    </p>
                                )}
                                <LineChart
                                    title={copy.items.detail.valueChartTitle}
                                    description={copy.items.detail.valueChartDescription}
                                    series={valueSeries}
                                    referenceLines={valueReferenceLines}
                                    valuePreset="money"
                                    formatY={formatMoney}
                                    yAxisLabel={copy.items.detail.valueAxisLabel}
                                    status={chartStatus}
                                    height={320}
                                />
                            </section>

                            <section className="neu-card">
                                <SectionHeader
                                    number="04"
                                    title={copy.items.detail.sectionHistoryTable}
                                    meta={<ApproxIndicator reason={copy.items.detail.valueChartDescription} />}
                                />
                                <DataTable
                                    key={query.market}
                                    columns={historyColumns}
                                    rows={descendingHistory}
                                    rowKey={row => String(row.registro.registroId)}
                                    caption={copy.items.detail.historyTableCaption}
                                    initialSortKey="date"
                                    initialSortDirection="desc"
                                    maxRows={showAllHistory ? undefined : INITIAL_HISTORY_ROWS}
                                />
                                {descendingHistory.length > INITIAL_HISTORY_ROWS && (
                                    <div className="mt-4 flex justify-end">
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            aria-expanded={showAllHistory}
                                            onClick={() => setShowAllHistory(prev => !prev)}
                                        >
                                            {showAllHistory
                                                ? copy.items.detail.showFewerHistory(INITIAL_HISTORY_ROWS)
                                                : copy.items.detail.showAllHistory(
                                                      formatInteger(descendingHistory.length),
                                                  )}
                                        </Button>
                                    </div>
                                )}
                            </section>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
