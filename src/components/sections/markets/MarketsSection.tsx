import { useMemo } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import { BarChart, CHART_TOKENS, LineChart, type ReferenceLine } from "../../charts/index.ts";
import {
    ApproxIndicator,
    DataTable,
    EmptyState,
    FilterBar,
    Kpi,
    MarketLabel,
    SectionHeader,
    Value,
    type DataTableColumn,
    type FilterValues,
} from "../../ui/index.ts";
import type { ItemSpreadDto, MarketFilter, MarketsDto } from "../../../lib/api/types.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { copy } from "../../../lib/copy.ts";
import { buildPageHref, type Range } from "../../../lib/filters.ts";
import { formatDateTime, formatInteger, formatMoney, formatRatio } from "../../../lib/format.ts";
import {
    buildHistoryRows,
    buildLiquidationRows,
    buildPairSeries,
    buildSpreadBars,
    describeSaleFee,
    getPairs,
    grossNullReason,
    netNullReason,
    pairLabel,
    type HistoryRow,
    type LiquidationRow,
} from "./markets-data.ts";
import { getOrderedMarkets } from "../../../lib/markets.ts";
import { missingPriceReason } from "./shared.ts";
import { ItemLink, NoRegistrosState, RegistroRef, RequestState } from "./SharedBlocks.tsx";

export type MarketsFilterQuery = { market: MarketFilter; range: Range };

export interface MarketsSectionProps {
    initialMarkets: MarketsDto | null;
    initialQuery: MarketsFilterQuery;
    initialError?: string | null;
}

const text = copy.markets;

function formatTooltipDate(value: Date | number): string {
    return formatDateTime(new Date(value).toISOString());
}

function parityLine(value: number): ReferenceLine[] {
    return [{ value, label: text.history.parity, colorToken: CHART_TOKENS.muted, dashed: false }];
}

function hasValues(series: ReturnType<typeof buildPairSeries>): boolean {
    return series.some(line => line.points.some(point => point.y !== null));
}

const liquidationColumns: DataTableColumn<LiquidationRow>[] = [
    {
        key: "market",
        header: text.liquidation.columns.market,
        render: row => <MarketLabel market={row.market} />,
    },
    {
        key: "gross",
        header: text.liquidation.columns.gross,
        numeric: true,
        render: row => <Value value={row.grossPricedValue} format="money" nullReason={grossNullReason(row)} />,
    },
    {
        key: "fee",
        header: text.liquidation.columns.fee,
        render: row => (
            <span className="text-[13px]">{row.saleFee ? describeSaleFee(row.saleFee) : netNullReason(row)}</span>
        ),
    },
    {
        key: "feeAmount",
        header: text.liquidation.columns.feeAmount,
        numeric: true,
        render: row => <Value value={row.feeAmount} format="money" nullReason={netNullReason(row)} />,
    },
    {
        key: "net",
        header: text.liquidation.columns.net,
        numeric: true,
        emphasis: true,
        render: row => <Value value={row.netValue} format="money" nullReason={netNullReason(row)} />,
    },
    {
        key: "coverage",
        header: text.liquidation.columns.coverage,
        numeric: true,
        render: row => (
            <span className="inline-flex flex-col items-end gap-0.5">
                <span>
                    {text.liquidation.coverage(formatInteger(row.pricedUnits), formatInteger(row.holdingUnits))}
                </span>
                <Value
                    value={row.coveragePercent}
                    format="points"
                    nullReason={text.liquidation.reasons.noHoldings}
                    className="text-[12px] text-muted"
                />
            </span>
        ),
    },
];

export function MarketsSection({ initialMarkets, initialQuery, initialError = null }: MarketsSectionProps) {
    const hydrated = useHydrated();
    const {
        data: loaded,
        query,
        setQuery,
        status,
        error,
        retry,
    } = useFilteredData<MarketsDto | null, MarketsFilterQuery>("/api/stats/markets", initialQuery, initialMarkets);
    const data = error ? null : loaded;

    function handleFilterChange(patch: Partial<FilterValues>) {
        setQuery(current => ({
            market: (patch.market ?? current.market) as MarketFilter,
            range: (patch.range ?? current.range) as Range,
        }));
    }

    const liquidationRows = useMemo(() => (data ? buildLiquidationRows(data.liquidation) : []), [data]);
    const winnerMarkets = useMemo(() => (data ? getOrderedMarkets(data.winners) : []), [data]);
    const spreadSeries = useMemo(() => (data ? buildPairSeries(data.history, "spread") : []), [data]);
    const ratioSeries = useMemo(() => (data ? buildPairSeries(data.history, "ratio") : []), [data]);
    const historyRows = useMemo(() => (data ? buildHistoryRows(data.history) : []), [data]);
    const pairs = useMemo(() => (data ? getPairs(data.history) : []), [data]);
    const spreadBars = useMemo(() => (data ? buildSpreadBars(data.topSpreads) : []), [data]);
    const priceMarkets = useMemo(
        () => (data && data.topSpreads.length > 0 ? getOrderedMarkets(data.topSpreads[0].prices) : []),
        [data],
    );

    const historyColumns = useMemo<DataTableColumn<HistoryRow>[]>(
        () => [
            {
                key: "registro",
                header: text.history.registroColumn,
                render: row => <RegistroRef registro={row.registro} />,
            },
            ...pairs.flatMap<DataTableColumn<HistoryRow>>(pair => [
                {
                    key: `${pair.key}-spread`,
                    header: `${pairLabel(pair, "spread")} · ${text.history.spreadSuffix}`,
                    numeric: true,
                    render: row => (
                        <Value
                            value={row.pairs[pair.key]?.spread}
                            format="signedMoney"
                            nullReason={text.nullReasons.missingTotal}
                        />
                    ),
                },
                {
                    key: `${pair.key}-ratio`,
                    header: `${pairLabel(pair, "ratio")} · ${text.history.ratioSuffix}`,
                    numeric: true,
                    render: row => (
                        <Value
                            value={row.pairs[pair.key]?.ratio}
                            format="ratio"
                            nullReason={text.nullReasons.missingTotal}
                        />
                    ),
                },
            ]),
        ],
        [pairs],
    );

    const spreadColumns = useMemo<DataTableColumn<ItemSpreadDto>[]>(
        () => [
            {
                key: "rank",
                header: text.topSpreads.columns.rank,
                numeric: true,
                render: row => formatInteger((data?.topSpreads.indexOf(row) ?? 0) + 1),
            },
            {
                key: "item",
                header: text.topSpreads.columns.item,
                render: row => <ItemLink itemId={row.itemId} name={row.name} />,
            },
            {
                key: "spread",
                header: text.topSpreads.columns.spread,
                numeric: true,
                emphasis: true,
                render: row => <Value value={row.spread} format="money" />,
            },
            ...priceMarkets.map<DataTableColumn<ItemSpreadDto>>(market => ({
                key: market,
                header: copy.common.markets[market],
                numeric: true,
                render: row => (
                    <Value value={row.prices[market]} format="money" nullReason={missingPriceReason(market)} />
                ),
            })),
        ],
        [data, priceMarkets],
    );

    const loading = status === "loading";
    const activeError = error?.message ?? (data === null ? initialError : null);
    const registro = data?.registro ?? null;
    const compares = winnerMarkets.length > 1;

    return (
        <div>
            <FilterBar
                values={query}
                showMarket
                showRange
                onChange={hydrated ? handleFilterChange : undefined}
                buildHref={patch => buildPageHref("/mercados", query, patch)}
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
                    resetHref={buildPageHref("/mercados", query, { range: "all" })}
                    onReset={hydrated ? () => handleFilterChange({ range: "all" }) : undefined}
                />
            )}

            {data && (registro || liquidationRows.length > 0) && (
                <div
                    className={`space-y-10 transition-opacity lg:space-y-12 ${loading ? "opacity-60" : "opacity-100"}`}
                >
                    <section className="neu-card" aria-label={text.liquidation.title}>
                        <SectionHeader
                            number={text.liquidation.number}
                            title={text.liquidation.title}
                            meta={
                                <>
                                    {registro && <RegistroRef registro={registro} />}
                                    {data.isLiquidationApproximation && (
                                        <ApproxIndicator reason={text.liquidation.approxReason} showText />
                                    )}
                                </>
                            }
                        />
                        <div className="layout-grid gap-y-6">
                            {liquidationRows.map(row => (
                                <div key={row.market} className="col-span-12 md:col-span-6 lg:col-span-4">
                                    <MarketLabel market={row.market} />
                                    <Kpi
                                        size="hero"
                                        label={text.liquidation.netLabel}
                                        value={
                                            <Value
                                                value={row.netValue}
                                                format="money"
                                                nullReason={netNullReason(row)}
                                            />
                                        }
                                        approx={data.isLiquidationApproximation && row.netValue !== null}
                                        approxReason={text.liquidation.approxReason}
                                        note={
                                            <span className="inline-flex flex-wrap gap-x-3">
                                                <span>
                                                    {text.liquidation.grossLabel}{" "}
                                                    <Value
                                                        value={row.grossPricedValue}
                                                        format="money"
                                                        nullReason={grossNullReason(row)}
                                                    />
                                                </span>
                                                <span>
                                                    {text.liquidation.coverageLabel}{" "}
                                                    {text.liquidation.coverage(
                                                        formatInteger(row.pricedUnits),
                                                        formatInteger(row.holdingUnits),
                                                    )}
                                                </span>
                                                {text.liquidation.conditions[row.market] && (
                                                    <span>{text.liquidation.conditions[row.market]}</span>
                                                )}
                                            </span>
                                        }
                                        className="mt-2"
                                    />
                                </div>
                            ))}
                        </div>
                        <DataTable
                            className="mt-8"
                            caption={text.liquidation.tableCaption}
                            columns={liquidationColumns}
                            rows={liquidationRows}
                            rowKey={row => row.market}
                        />
                    </section>

                    {registro && (
                        <section className="neu-card" aria-label={text.winners.title}>
                            <SectionHeader
                                number={text.winners.number}
                                title={text.winners.title}
                                meta={<RegistroRef registro={registro} />}
                            />
                            {compares ? (
                                <div className="layout-grid gap-y-5">
                                    <div className="col-span-12 md:col-span-6">
                                        <Kpi
                                            size="hero"
                                            label={text.winners.comparableLabel}
                                            value={formatInteger(data.comparableItems)}
                                            note={text.winners.comparableNote}
                                        />
                                    </div>
                                    <div className="col-span-12 md:col-span-6">
                                        <Kpi
                                            size="hero"
                                            label={text.winners.tiedLabel}
                                            value={formatInteger(data.tiedItems)}
                                            note={text.winners.tiedNote}
                                        />
                                    </div>
                                    {winnerMarkets.map(market => (
                                        <div key={market} className="col-span-12 md:col-span-4">
                                            <Kpi
                                                label={text.winners.winnerLabel}
                                                value={formatInteger(data.winners[market])}
                                                note={<MarketLabel market={market} />}
                                            />
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <EmptyState
                                    title={text.winners.singleMarketTitle}
                                    description={text.winners.singleMarketDescription}
                                />
                            )}
                        </section>
                    )}

                    {registro && compares && (
                        <section className="neu-card" aria-label={text.history.title}>
                            <SectionHeader
                                number={text.history.number}
                                title={text.history.title}
                                meta={`${formatInteger(data.history.length)} ${text.history.points}`}
                            />
                            <div className="layout-grid gap-y-10">
                                <div className="col-span-12 lg:col-span-6">
                                    <LineChart
                                        title={text.history.spreadChartTitle}
                                        description={text.history.spreadChartDescription}
                                        status={hasValues(spreadSeries) ? "ready" : "empty"}
                                        emptyMessage={text.history.emptyMessage}
                                        series={spreadSeries}
                                        referenceLines={parityLine(0)}
                                        formatY={formatMoney}
                                        formatTooltipX={formatTooltipDate}
                                        yAxisLabel={text.history.spreadAxis}
                                        includeZero
                                        height={300}
                                    />
                                </div>
                                <div className="col-span-12 lg:col-span-6">
                                    <LineChart
                                        title={text.history.ratioChartTitle}
                                        description={text.history.ratioChartDescription}
                                        status={hasValues(ratioSeries) ? "ready" : "empty"}
                                        emptyMessage={text.history.emptyMessage}
                                        series={ratioSeries}
                                        referenceLines={parityLine(1)}
                                        formatY={value => formatRatio(value)}
                                        formatTooltipX={formatTooltipDate}
                                        yAxisLabel={text.history.ratioAxis}
                                        height={300}
                                    />
                                </div>
                            </div>
                            {historyRows.length > 0 && (
                                <details className="mt-8 pt-4">
                                    <summary className="min-h-11 cursor-pointer py-2 text-[14px] font-semibold text-ink">
                                        {text.showDetail(historyRows.length)}
                                    </summary>
                                    <DataTable
                                        className="mt-4"
                                        caption={text.history.tableCaption}
                                        columns={historyColumns}
                                        rows={historyRows}
                                        rowKey={row => String(row.registro.registroId)}
                                    />
                                </details>
                            )}
                        </section>
                    )}

                    {registro && compares && (
                        <section className="neu-card" aria-label={text.topSpreads.title}>
                            <SectionHeader
                                number={text.topSpreads.number}
                                title={text.topSpreads.title}
                                meta={<RegistroRef registro={registro} />}
                            />
                            <div className="layout-grid gap-y-10">
                                <div className="col-span-12 lg:col-span-6">
                                    <BarChart
                                        title={text.topSpreads.chartTitle}
                                        description={text.topSpreads.chartDescription}
                                        status={spreadBars.length > 0 ? "ready" : "empty"}
                                        emptyMessage={text.topSpreads.emptyMessage}
                                        data={spreadBars}
                                        orientation="horizontal"
                                        colorMode="single"
                                        valuePreset="money"
                                        valueAxisLabel={text.topSpreads.valueAxis}
                                    />
                                </div>
                                <div className="col-span-12 lg:col-span-6">
                                    <DataTable
                                        caption={text.topSpreads.tableCaption}
                                        columns={spreadColumns}
                                        rows={data.topSpreads}
                                        rowKey={row => String(row.itemId)}
                                        emptyState={<EmptyState description={text.topSpreads.emptyMessage} />}
                                    />
                                </div>
                            </div>
                        </section>
                    )}
                </div>
            )}
        </div>
    );
}
