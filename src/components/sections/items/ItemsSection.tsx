import { useEffect, useMemo, useRef, useState } from "react";
import type { HoldingDto, ItemChangePeriod, ItemsDto, Market, MarketFilter } from "../../../lib/api/types.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { copy } from "../../../lib/copy/index.ts";
import { buildPageHref, type Range } from "../../../lib/filters.ts";
import { formatDate, formatDateTime, formatInteger, formatMoney } from "../../../lib/format.ts";
import {
    ApproxIndicator,
    Button,
    DataTable,
    Delta,
    EmptyState,
    ErrorState,
    FilterBar,
    Kpi,
    MarketLabel,
    SectionHeader,
    SegmentedControl,
    Select,
    TextField,
    Value,
    type DataTableColumn,
    type FilterValues,
    type SegmentedOption,
    type SelectOption,
} from "../../ui/index.ts";
import {
    ITEMS_SORT_KEYS,
    buildPositionSummaryRows,
    filterHoldingsByQuery,
    getHoldingSortValue,
    getVisibleMarkets,
    resolveTableMarket,
    summarizeHoldingsTotals,
    type ItemsSortKey,
    type ItemsTableUrlState,
    type PositionMarketRow,
    type SortDirection,
} from "./mappers.ts";

export interface ItemsSectionProps {
    initialData: ItemsDto;
    initialMarket: MarketFilter;
    initialRange: Range;
    initialTableState: ItemsTableUrlState;
}

type ItemsFilterQuery = {
    market: MarketFilter;
    range: Range;
};

const TABLE_MARKET_OPTIONS: readonly SegmentedOption<Market>[] = [
    { value: "steam", label: copy.common.markets.steam },
    { value: "csfloat", label: copy.common.markets.csfloat },
    { value: "gamerpay", label: copy.common.markets.gamerpay },
];

const SORT_OPTIONS: readonly SelectOption[] = [
    { value: "value", label: copy.items.columns.value },
    { value: "name", label: copy.items.columns.item },
    { value: "quantity", label: copy.items.columns.quantity },
    { value: "averagePurchasePrice", label: copy.items.columns.averagePurchasePrice },
    { value: "invested", label: copy.items.columns.invested },
    { value: "price", label: copy.items.columns.price },
    { value: "profitLoss", label: copy.items.columns.profitLoss },
    { value: "weightPercent", label: copy.items.columns.weightPercent },
    { value: "changePrevious", label: copy.items.columns.changePrevious },
    { value: "change7d", label: copy.items.columns.change7d },
    { value: "change30d", label: copy.items.columns.change30d },
    { value: "maximumPrice", label: copy.items.columns.maximumPrice },
    { value: "minimumPrice", label: copy.items.columns.minimumPrice },
    { value: "breakEven", label: copy.items.columns.breakEven },
];

function syncClientParams(next: { q: string; sort: ItemsSortKey; dir: SortDirection; tableMarket?: Market }) {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next.q.trim()) {
        url.searchParams.set("q", next.q.trim());
    } else {
        url.searchParams.delete("q");
    }
    url.searchParams.set("sort", next.sort);
    url.searchParams.set("dir", next.dir);
    if (next.tableMarket) {
        url.searchParams.set("tableMarket", next.tableMarket);
    } else {
        url.searchParams.delete("tableMarket");
    }
    window.history.replaceState(window.history.state, "", url);
}

function getPriceNullReason(market: Market, hasRegistro: boolean): string {
    if (!hasRegistro) return copy.items.nullReasons.noRegistro;
    if (market === "gamerpay") return copy.items.nullReasons.gamerpayNoPrice;
    return copy.items.nullReasons.noPriceInLastRegistro;
}

function getChangeNullReason(
    market: Market,
    hasRegistro: boolean,
    hasBaseline: boolean,
    hasCurrentPrice: boolean,
): string {
    if (!hasRegistro) return copy.items.nullReasons.noRegistro;
    if (!hasBaseline) return copy.items.nullReasons.noBaseline;
    if (!hasCurrentPrice) return getPriceNullReason(market, hasRegistro);
    return copy.items.nullReasons.missingPriceInComparison;
}

function buildStaticHref(
    current: ItemsFilterQuery,
    tableState: { q: string; sort: ItemsSortKey; dir: SortDirection; tableMarket: Market },
    patch: Partial<FilterValues>,
): string {
    const base = buildPageHref("/items", current, patch);
    const url = new URL(base, "https://local.invalid");
    if (tableState.q.trim()) url.searchParams.set("q", tableState.q.trim());
    url.searchParams.set("sort", tableState.sort);
    url.searchParams.set("dir", tableState.dir);
    const nextMarket = (patch.market ?? current.market) as MarketFilter;
    if (nextMarket === "all") {
        url.searchParams.set("tableMarket", tableState.tableMarket);
    }
    return url.search ? `${url.pathname}${url.search}` : url.pathname;
}

export function ItemsSection({ initialData, initialMarket, initialRange, initialTableState }: ItemsSectionProps) {
    const [hydrated, setHydrated] = useState(false);
    const [searchQuery, setSearchQuery] = useState(initialTableState.q);
    const [sortKey, setSortKey] = useState<ItemsSortKey>(initialTableState.sort);
    const [sortDir, setSortDir] = useState<SortDirection>(initialTableState.dir);
    const [selectedTableMarket, setSelectedTableMarket] = useState<Market>(initialTableState.tableMarket);
    const [externalSortVersion, setExternalSortVersion] = useState(0);
    const tableWrapperRef = useRef<HTMLDivElement>(null);

    const { data, query, setQuery, status, error, retry } = useFilteredData<ItemsDto, ItemsFilterQuery>(
        "/api/stats/items",
        { market: initialMarket, range: initialRange },
        initialData,
    );

    useEffect(() => {
        setHydrated(true);
    }, []);

    const visibleMarkets = useMemo(() => getVisibleMarkets(query.market), [query.market]);
    const activeTableMarket = resolveTableMarket(query.market, selectedTableMarket);
    const hasRegistro = data.registro !== null;

    const holdingsTotals = useMemo(() => summarizeHoldingsTotals(data.holdings.items), [data.holdings.items]);
    const filteredHoldings = useMemo(
        () => filterHoldingsByQuery(data.holdings.items, searchQuery),
        [data.holdings.items, searchQuery],
    );
    const positionRows = useMemo(
        () => buildPositionSummaryRows(data.positions, visibleMarkets),
        [data.positions, visibleMarkets],
    );

    const handleFilterChange = (patch: Partial<FilterValues>) => {
        const nextMarket = (patch.market ?? query.market) as MarketFilter;
        const nextRange = (patch.range ?? query.range) as Range;
        setQuery({ market: nextMarket, range: nextRange });
        if (nextMarket !== "all") {
            setSelectedTableMarket(nextMarket);
            syncClientParams({ q: searchQuery, sort: sortKey, dir: sortDir });
        }
    };

    const handleTableMarketChange = (market: Market) => {
        setSelectedTableMarket(market);
        syncClientParams({ q: searchQuery, sort: sortKey, dir: sortDir, tableMarket: market });
    };

    const handleSearchChange = (value: string) => {
        setSearchQuery(value);
        syncClientParams({
            q: value,
            sort: sortKey,
            dir: sortDir,
            tableMarket: query.market === "all" ? activeTableMarket : undefined,
        });
    };

    const handleExternalSort = (nextKey: ItemsSortKey, nextDir: SortDirection) => {
        setSortKey(nextKey);
        setSortDir(nextDir);
        setExternalSortVersion(prev => prev + 1);
        syncClientParams({
            q: searchQuery,
            sort: nextKey,
            dir: nextDir,
            tableMarket: query.market === "all" ? activeTableMarket : undefined,
        });
    };

    const holdingsColumns = useMemo<DataTableColumn<HoldingDto>[]>(() => {
        const renderChangeCell = (row: HoldingDto, period: ItemChangePeriod) => {
            const marketData = row.markets[activeTableMarket];
            const change = marketData?.changes[period] ?? null;
            const hasBaseline = data.baselines[period] !== null;
            const hasCurrentPrice = marketData?.price !== null && marketData?.price !== undefined;

            if (!change) {
                return (
                    <Value
                        value={null}
                        format="points"
                        nullReason={getChangeNullReason(activeTableMarket, hasRegistro, hasBaseline, hasCurrentPrice)}
                    />
                );
            }

            return (
                <div className="flex flex-col items-end gap-0.5 text-[13px] whitespace-nowrap">
                    <Delta value={change.percent} kind="points" nullReason={copy.items.nullReasons.zeroBase} />
                    <Value value={change.absolute} format="signedMoney" className="text-[11px] text-muted" />
                </div>
            );
        };

        return [
            {
                key: "name",
                header: copy.items.columns.item,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "name"),
                render: row => (
                    <div className="flex max-w-[220px] min-w-[160px] flex-col gap-0.5 text-[13px]">
                        <a
                            href={`/items/${row.itemId}`}
                            className="font-semibold text-ink underline decoration-rule-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                        >
                            {row.name}
                        </a>
                        <span className="tnum text-[11px] text-muted">#{row.itemId}</span>
                    </div>
                ),
            },
            {
                key: "quantity",
                header: copy.items.columns.quantity,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "quantity"),
                render: row => (
                    <Value value={row.quantity} format="integer" className="text-[13px] whitespace-nowrap" />
                ),
            },
            {
                key: "averagePurchasePrice",
                header: copy.items.columns.averagePurchasePrice,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "averagePurchasePrice"),
                render: row => (
                    <Value value={row.averagePurchasePrice} format="money" className="text-[13px] whitespace-nowrap" />
                ),
            },
            {
                key: "invested",
                header: copy.items.columns.invested,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "invested"),
                render: row => <Value value={row.invested} format="money" className="text-[13px] whitespace-nowrap" />,
            },
            {
                key: "price",
                header: copy.items.columns.price,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "price"),
                render: row => (
                    <Value
                        value={row.markets[activeTableMarket]?.price ?? null}
                        format="money"
                        nullReason={getPriceNullReason(activeTableMarket, hasRegistro)}
                        className="text-[13px] whitespace-nowrap"
                    />
                ),
            },
            {
                key: "value",
                header: copy.items.columns.value,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "value"),
                render: row => (
                    <Value
                        value={row.markets[activeTableMarket]?.value ?? null}
                        format="money"
                        nullReason={getPriceNullReason(activeTableMarket, hasRegistro)}
                        className="text-[13px] whitespace-nowrap"
                    />
                ),
            },
            {
                key: "profitLoss",
                header: copy.items.columns.profitLoss,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "profitLoss"),
                render: row => {
                    const profitLoss = row.markets[activeTableMarket]?.profitLoss ?? null;
                    if (!profitLoss) {
                        return (
                            <Value
                                value={null}
                                format="money"
                                nullReason={getPriceNullReason(activeTableMarket, hasRegistro)}
                                className="text-[13px] whitespace-nowrap"
                            />
                        );
                    }
                    return (
                        <div className="flex flex-col items-end gap-0.5 text-[13px] whitespace-nowrap">
                            <Delta value={profitLoss.absolute} kind="money" />
                            <Delta
                                value={profitLoss.percent}
                                kind="points"
                                nullReason={copy.items.nullReasons.zeroBase}
                                className="text-[11px]"
                            />
                        </div>
                    );
                },
            },
            {
                key: "weightPercent",
                header: copy.items.columns.weightPercent,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "weightPercent"),
                render: row => (
                    <Value
                        value={row.markets[activeTableMarket]?.weightPercent ?? null}
                        format="points"
                        nullReason={getPriceNullReason(activeTableMarket, hasRegistro)}
                        className="text-[13px] whitespace-nowrap"
                    />
                ),
            },
            {
                key: "changePrevious",
                header: copy.items.columns.changePrevious,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "changePrevious"),
                render: row => renderChangeCell(row, "previous"),
            },
            {
                key: "change7d",
                header: copy.items.columns.change7d,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "change7d"),
                render: row => renderChangeCell(row, "7d"),
            },
            {
                key: "change30d",
                header: copy.items.columns.change30d,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "change30d"),
                render: row => renderChangeCell(row, "30d"),
            },
            {
                key: "maximumPrice",
                header: copy.items.columns.maximumPrice,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "maximumPrice"),
                render: row => {
                    const extreme = row.markets[activeTableMarket]?.maximumPrice ?? null;
                    if (!extreme) {
                        return (
                            <Value
                                value={null}
                                format="money"
                                nullReason={copy.items.nullReasons.noObservationsInRange}
                                className="text-[13px] whitespace-nowrap"
                            />
                        );
                    }
                    return (
                        <div className="flex flex-col items-end gap-0.5 text-[13px] whitespace-nowrap">
                            <Value value={extreme.value} format="money" />
                            <a
                                href={`/registros/${extreme.registro.registroId}`}
                                className="tnum text-[11px] text-muted no-underline transition-colors hover:text-accent"
                            >
                                {formatDate(extreme.registro.date)}
                            </a>
                        </div>
                    );
                },
            },
            {
                key: "minimumPrice",
                header: copy.items.columns.minimumPrice,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "minimumPrice"),
                render: row => {
                    const extreme = row.markets[activeTableMarket]?.minimumPrice ?? null;
                    if (!extreme) {
                        return (
                            <Value
                                value={null}
                                format="money"
                                nullReason={copy.items.nullReasons.noObservationsInRange}
                                className="text-[13px] whitespace-nowrap"
                            />
                        );
                    }
                    return (
                        <div className="flex flex-col items-end gap-0.5 text-[13px] whitespace-nowrap">
                            <Value value={extreme.value} format="money" />
                            <a
                                href={`/registros/${extreme.registro.registroId}`}
                                className="tnum text-[11px] text-muted no-underline transition-colors hover:text-accent"
                            >
                                {formatDate(extreme.registro.date)}
                            </a>
                        </div>
                    );
                },
            },
            {
                key: "breakEven",
                header: copy.items.columns.breakEven,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "breakEven"),
                render: row => (
                    <Value
                        value={row.markets[activeTableMarket]?.breakEven ?? null}
                        format="money"
                        nullReason={
                            activeTableMarket === "gamerpay"
                                ? copy.items.nullReasons.gamerpayClosed
                                : copy.items.nullReasons.noBreakEven
                        }
                        className="text-[13px] whitespace-nowrap"
                    />
                ),
            },
        ];
    }, [activeTableMarket, data.baselines, hasRegistro]);

    useEffect(() => {
        const container = tableWrapperRef.current;
        if (!container) return;

        const observer = new MutationObserver(() => {
            const headers = Array.from(container.querySelectorAll<HTMLTableCellElement>("thead th"));
            const activeIndex = headers.findIndex(th => {
                const state = th.getAttribute("aria-sort");
                return state === "ascending" || state === "descending";
            });
            if (activeIndex < 0) return;
            const nextKey = ITEMS_SORT_KEYS[activeIndex];
            const nextDir: SortDirection =
                headers[activeIndex].getAttribute("aria-sort") === "ascending" ? "asc" : "desc";
            if (!nextKey) return;
            setSortKey(prev => (prev === nextKey ? prev : nextKey));
            setSortDir(prev => (prev === nextDir ? prev : nextDir));
            syncClientParams({
                q: searchQuery,
                sort: nextKey,
                dir: nextDir,
                tableMarket: query.market === "all" ? activeTableMarket : undefined,
            });
        });

        observer.observe(container, { attributes: true, attributeFilter: ["aria-sort"], subtree: true });
        return () => observer.disconnect();
    }, [activeTableMarket, query.market, searchQuery, externalSortVersion]);

    const positionColumns = useMemo<DataTableColumn<PositionMarketRow>[]>(
        () => [
            {
                key: "market",
                header: copy.items.positionsMarket,
                render: row => <MarketLabel market={row.market} />,
            },
            {
                key: "profit",
                header: copy.items.positionsProfit,
                numeric: true,
                render: row => (
                    <div className="flex flex-col items-end gap-0.5">
                        <span className="font-semibold text-ink">{formatInteger(row.profit.count)}</span>
                        <span className="text-[12px] text-muted">
                            {formatMoney(row.profit.value)} · <Delta value={row.profit.profitLoss} kind="money" />
                        </span>
                    </div>
                ),
            },
            {
                key: "loss",
                header: copy.items.positionsLoss,
                numeric: true,
                render: row => (
                    <div className="flex flex-col items-end gap-0.5">
                        <span className="font-semibold text-ink">{formatInteger(row.loss.count)}</span>
                        <span className="text-[12px] text-muted">
                            {formatMoney(row.loss.value)} · <Delta value={row.loss.profitLoss} kind="money" />
                        </span>
                    </div>
                ),
            },
            {
                key: "breakEven",
                header: copy.items.positionsBreakEven,
                numeric: true,
                render: row => (
                    <div className="flex flex-col items-end gap-0.5">
                        <span className="font-semibold text-ink">{formatInteger(row.breakEven.count)}</span>
                        <span className="text-[12px] text-muted">
                            {formatMoney(row.breakEven.value)} · <Delta value={row.breakEven.profitLoss} kind="money" />
                        </span>
                    </div>
                ),
            },
            {
                key: "unpricedCount",
                header: copy.items.positionsUnpriced,
                numeric: true,
                render: row => <Value value={row.unpricedCount} format="integer" />,
            },
        ],
        [],
    );

    const isTotallyEmpty = data.holdings.totalCount === 0 && data.registro === null;

    return (
        <div>
            <FilterBar
                values={{ market: query.market, range: query.range }}
                showMarket
                showRange
                onChange={hydrated ? handleFilterChange : undefined}
                buildHref={
                    hydrated
                        ? undefined
                        : patch =>
                              buildStaticHref(
                                  query,
                                  { q: searchQuery, sort: sortKey, dir: sortDir, tableMarket: activeTableMarket },
                                  patch,
                              )
                }
            />

            {error && (
                <ErrorState
                    title={copy.common.errorDefaultTitle}
                    description={error.message}
                    onRetry={retry}
                    className="mb-8"
                />
            )}

            {isTotallyEmpty ? (
                <EmptyState title={copy.items.emptyTitle} description={copy.items.emptyDescription} />
            ) : (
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

                    <section className="mb-10">
                        <SectionHeader
                            number="01"
                            title={copy.items.sectionSummary}
                            meta={
                                data.registro ? (
                                    <span>
                                        {copy.items.referenceRegistroLabel}:{" "}
                                        <a
                                            href={`/registros/${data.registro.registroId}`}
                                            className="text-ink underline decoration-rule-strong underline-offset-4 hover:text-accent"
                                        >
                                            #{data.registro.registroId} · {formatDateTime(data.registro.date)}
                                        </a>
                                    </span>
                                ) : (
                                    <span>{copy.items.nullReasons.noRegistro}</span>
                                )
                            }
                        />

                        {!hasRegistro && (
                            <p className="mb-5 border-l-2 border-accent bg-surface px-4 py-3 text-[13px] text-ink">
                                {copy.items.noRegistrosInRangeNotice}
                            </p>
                        )}

                        {data.isApproximation && (
                            <div className="mb-5">
                                <ApproxIndicator reason={copy.items.approxExplanation} showText />
                            </div>
                        )}

                        <div className="swiss-grid mb-6 gap-y-4">
                            <div className="col-span-12 sm:col-span-4">
                                <Kpi label={copy.items.kpiPositions} value={formatInteger(data.holdings.totalCount)} />
                            </div>
                            <div className="col-span-12 sm:col-span-4">
                                <Kpi label={copy.items.kpiUnits} value={formatInteger(holdingsTotals.totalUnits)} />
                            </div>
                            <div className="col-span-12 sm:col-span-4">
                                <Kpi label={copy.items.kpiInvested} value={formatMoney(holdingsTotals.totalInvested)} />
                            </div>
                        </div>

                        <div className="mb-6 border-t border-rule pt-4">
                            <p className="m-0 mb-3 text-[11px] font-bold tracking-[0.03em] text-muted uppercase">
                                {copy.items.baselinesTitle}
                            </p>
                            <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-3">
                                {(
                                    [
                                        ["previous", copy.items.baselinePrevious],
                                        ["7d", copy.items.baseline7d],
                                        ["30d", copy.items.baseline30d],
                                    ] as const
                                ).map(([periodKey, label]) => {
                                    const baseline = data.baselines[periodKey];
                                    return (
                                        <div key={periodKey} className="border-l border-rule pl-3">
                                            <dt className="text-[11px] font-semibold tracking-[0.02em] text-muted uppercase">
                                                {label}
                                            </dt>
                                            <dd className="tnum m-0 mt-1 text-[14px] text-ink">
                                                {baseline ? (
                                                    <a
                                                        href={`/registros/${baseline.registroId}`}
                                                        className="text-ink underline decoration-rule-strong underline-offset-4 hover:text-accent"
                                                    >
                                                        #{baseline.registroId} · {formatDateTime(baseline.date)}
                                                    </a>
                                                ) : (
                                                    <Value
                                                        value={null}
                                                        format="datetime"
                                                        nullReason={copy.items.noBaselineInRange}
                                                    />
                                                )}
                                            </dd>
                                        </div>
                                    );
                                })}
                            </dl>
                        </div>

                        {positionRows.length > 0 && (
                            <DataTable
                                columns={positionColumns}
                                rows={positionRows}
                                rowKey={row => row.market}
                                caption={copy.items.positionsTableCaption}
                            />
                        )}
                    </section>

                    <section>
                        <SectionHeader
                            number="02"
                            title={copy.items.sectionTable}
                            meta={
                                <>
                                    <MarketLabel market={activeTableMarket} />
                                    <span>
                                        {copy.items.kpiLoadedMeta(filteredHoldings.length, data.holdings.totalCount)}
                                    </span>
                                </>
                            }
                        />

                        <div className="mb-6 grid grid-cols-1 gap-4 border-b border-rule pb-5 md:grid-cols-12 md:items-end">
                            <div className="md:col-span-4">
                                <TextField
                                    label={copy.items.searchLabel}
                                    type="search"
                                    value={searchQuery}
                                    placeholder={copy.items.searchPlaceholder}
                                    onChange={event => handleSearchChange(event.currentTarget.value)}
                                />
                            </div>

                            {query.market === "all" && (
                                <div className="md:col-span-4">
                                    <SegmentedControl
                                        label={copy.items.tableMarketSelectorLabel}
                                        options={TABLE_MARKET_OPTIONS}
                                        value={activeTableMarket}
                                        onChange={handleTableMarketChange}
                                    />
                                </div>
                            )}

                            <div className={query.market === "all" ? "md:col-span-2" : "md:col-span-4"}>
                                <Select
                                    label={copy.items.sortFieldLabel}
                                    options={SORT_OPTIONS}
                                    value={sortKey}
                                    onChange={event =>
                                        handleExternalSort(event.currentTarget.value as ItemsSortKey, sortDir)
                                    }
                                />
                            </div>

                            <div className="flex items-end gap-2 md:col-span-2">
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    fullWidth
                                    onClick={() => handleExternalSort(sortKey, sortDir === "asc" ? "desc" : "asc")}
                                    aria-label={`${copy.items.sortDirectionLabel}: ${
                                        sortDir === "asc" ? copy.items.sortAsc : copy.items.sortDesc
                                    }`}
                                >
                                    {sortDir === "asc" ? `▲ ${copy.items.sortAsc}` : `▼ ${copy.items.sortDesc}`}
                                </Button>
                                {searchQuery.trim() && (
                                    <Button variant="ghost" size="sm" onClick={() => handleSearchChange("")}>
                                        {copy.items.clearSearch}
                                    </Button>
                                )}
                            </div>
                        </div>

                        <div ref={tableWrapperRef}>
                            <DataTable
                                key={`${activeTableMarket}-${externalSortVersion}`}
                                columns={holdingsColumns}
                                rows={filteredHoldings}
                                rowKey={row => String(row.itemId)}
                                caption={copy.items.tableCaption(copy.common.markets[activeTableMarket])}
                                initialSortKey={sortKey}
                                initialSortDirection={sortDir}
                                className="[&_th]:whitespace-nowrap"
                                emptyState={
                                    <EmptyState
                                        title={copy.items.emptySearchTitle}
                                        description={copy.items.emptySearchDescription(searchQuery.trim())}
                                        action={
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                onClick={() => handleSearchChange("")}
                                            >
                                                {copy.items.clearSearch}
                                            </Button>
                                        }
                                    />
                                }
                            />
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
