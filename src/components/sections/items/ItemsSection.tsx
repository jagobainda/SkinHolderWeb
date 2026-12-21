import { useMemo, useState } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import type { HoldingDto, ItemChangePeriod, ItemsDto, Market, MarketFilter } from "../../../lib/api/types.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { useGridPageSize } from "../../../lib/client/use-grid-page-size.ts";
import { copy } from "../../../lib/copy.ts";
import { buildPageHref, type Range } from "../../../lib/filters.ts";
import { formatInteger, formatMoney } from "../../../lib/format.ts";
import { MARKET_ORDER } from "../../../lib/markets.ts";
import { computePagination, pageContaining } from "../../../lib/pagination.ts";
import {
    Button,
    DataTable,
    Delta,
    EmptyState,
    ErrorState,
    FilterBar,
    Kpi,
    MarketLabel,
    Pagination,
    SectionHeader,
    SegmentedControl,
    Select,
    TextField,
    Value,
    type DataTableColumn,
    type FilterValues,
    type SegmentedOption,
} from "../../ui/index.ts";
import {
    filterHoldingsByQuery,
    getHoldingSortValue,
    resolveTableMarket,
    sortHoldings,
    summarizeHoldingsTotals,
    type ItemsSortKey,
    type ItemsTableUrlState,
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

const TABLE_MARKET_OPTIONS: readonly SegmentedOption<Market>[] = MARKET_ORDER.map(market => ({
    value: market,
    label: copy.common.markets[market],
}));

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

function getPriceNullReason(hasRegistro: boolean): string {
    if (!hasRegistro) return copy.items.nullReasons.noRegistro;
    return copy.items.nullReasons.noPriceInLastRegistro;
}

function getChangeNullReason(hasRegistro: boolean, hasBaseline: boolean, hasCurrentPrice: boolean): string {
    if (!hasRegistro) return copy.items.nullReasons.noRegistro;
    if (!hasBaseline) return copy.items.nullReasons.noBaseline;
    if (!hasCurrentPrice) return getPriceNullReason(hasRegistro);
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
    const hydrated = useHydrated();
    const [firstIndex, setFirstIndex] = useState(0);
    const [searchQuery, setSearchQuery] = useState(initialTableState.q);
    const [sortKey, setSortKey] = useState<ItemsSortKey>(initialTableState.sort);
    const [sortDir, setSortDir] = useState<SortDirection>(initialTableState.dir);
    const [selectedTableMarket, setSelectedTableMarket] = useState<Market>(initialTableState.tableMarket);

    const { data, query, setQuery, status, error, retry } = useFilteredData<ItemsDto, ItemsFilterQuery>(
        "/api/stats/items",
        { market: initialMarket, range: initialRange },
        initialData,
    );

    const activeTableMarket = resolveTableMarket(query.market, selectedTableMarket);
    const hasRegistro = data.registro !== null;

    const holdingsTotals = useMemo(() => summarizeHoldingsTotals(data.holdings.items), [data.holdings.items]);
    const filteredHoldings = useMemo(
        () => filterHoldingsByQuery(data.holdings.items, searchQuery),
        [data.holdings.items, searchQuery],
    );
    const sortedHoldings = useMemo(
        () => sortHoldings(filteredHoldings, activeTableMarket, sortKey, sortDir),
        [filteredHoldings, activeTableMarket, sortKey, sortDir],
    );
    const totalCount = sortedHoldings.length;
    const { rowsPerPage, setRowsArea } = useGridPageSize(totalCount);
    const pagination = computePagination(pageContaining(firstIndex, rowsPerPage, totalCount), rowsPerPage, totalCount);
    const pageRows =
        pagination.startIndex > 0 ? sortedHoldings.slice(pagination.startIndex - 1, pagination.endIndex) : [];

    const handleFilterChange = (patch: Partial<FilterValues>) => {
        setFirstIndex(0);
        const nextMarket = (patch.market ?? query.market) as MarketFilter;
        const nextRange = (patch.range ?? query.range) as Range;
        setQuery({ market: nextMarket, range: nextRange });
        if (nextMarket !== "all") {
            setSelectedTableMarket(nextMarket);
            syncClientParams({ q: searchQuery, sort: sortKey, dir: sortDir });
        }
    };

    const handleTableMarketChange = (market: Market) => {
        setFirstIndex(0);
        setSelectedTableMarket(market);
        syncClientParams({ q: searchQuery, sort: sortKey, dir: sortDir, tableMarket: market });
    };

    const handleSearchChange = (value: string) => {
        setFirstIndex(0);
        setSearchQuery(value);
        syncClientParams({
            q: value,
            sort: sortKey,
            dir: sortDir,
            tableMarket: query.market === "all" ? activeTableMarket : undefined,
        });
    };

    const handleSortChange = (nextKey: ItemsSortKey, nextDir: SortDirection) => {
        setFirstIndex(0);
        setSortKey(nextKey);
        setSortDir(nextDir);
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
                        nullReason={getChangeNullReason(hasRegistro, hasBaseline, hasCurrentPrice)}
                    />
                );
            }

            return (
                <div className="inline-flex items-baseline gap-1.5 text-[13px] whitespace-nowrap">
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
                    <a
                        href={`/items/${row.itemId}`}
                        title={row.name}
                        className="inline-flex min-h-11 max-w-full min-w-0 items-center text-[13px] font-semibold text-ink underline decoration-rule-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent focus-visible:outline-offset-[-2px]"
                    >
                        <span className="xl:truncate">{row.name}</span>
                    </a>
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
                    <Value
                        value={row.averagePurchasePrice}
                        format="money"
                        nullReason={copy.items.nullReasons.noPurchaseCost}
                        className="text-[13px] whitespace-nowrap"
                    />
                ),
            },
            {
                key: "invested",
                header: copy.items.columns.invested,
                numeric: true,
                sortable: true,
                sortValue: row => getHoldingSortValue(row, activeTableMarket, "invested"),
                render: row => (
                    <Value
                        value={row.invested}
                        format="money"
                        nullReason={copy.items.nullReasons.noPurchaseCost}
                        className="text-[13px] whitespace-nowrap"
                    />
                ),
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
                        nullReason={getPriceNullReason(hasRegistro)}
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
                        nullReason={getPriceNullReason(hasRegistro)}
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
                    const marketData = row.markets[activeTableMarket];
                    const profitLoss = marketData?.profitLoss ?? null;
                    if (!profitLoss) {
                        const hasCurrentPrice = marketData?.price !== null && marketData?.price !== undefined;
                        return (
                            <Value
                                value={null}
                                format="money"
                                nullReason={
                                    hasRegistro && hasCurrentPrice && row.averagePurchasePrice === null
                                        ? copy.items.nullReasons.noPurchaseCost
                                        : getPriceNullReason(hasRegistro)
                                }
                                className="text-[13px] whitespace-nowrap"
                            />
                        );
                    }
                    return (
                        <div className="inline-flex items-baseline gap-1.5 text-[13px] whitespace-nowrap">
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
        ];
    }, [activeTableMarket, data.baselines, hasRegistro]);

    const isTotallyEmpty = data.holdings.totalCount === 0 && data.registro === null;

    return (
        <div className="flex min-w-0 flex-1 flex-col">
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

            {error && <ErrorState title={copy.common.errorDefaultTitle} description={error.message} onRetry={retry} />}

            {error ? null : isTotallyEmpty ? (
                <section className="neu-card xl:flex-1" aria-label={copy.items.sectionTable}>
                    <EmptyState title={copy.items.emptyTitle} description={copy.items.emptyDescription} />
                </section>
            ) : (
                <div
                    aria-busy={status === "loading" ? "true" : undefined}
                    className={`flex flex-1 flex-col gap-section ${
                        status === "loading"
                            ? "opacity-60 transition-opacity duration-150 motion-reduce:transition-none"
                            : ""
                    }`.trim()}
                >
                    {status === "loading" && (
                        <p role="status" className="sr-only">
                            {copy.common.loading}
                        </p>
                    )}

                    <div className="grid gap-tile sm:grid-cols-3">
                        <Kpi
                            label={copy.items.kpiInvested}
                            value={formatMoney(holdingsTotals.totalInvested)}
                            className="py-3!"
                        />
                        <Kpi
                            label={copy.items.kpiPositions}
                            value={formatInteger(data.holdings.totalCount)}
                            className="py-3!"
                        />
                        <Kpi
                            label={copy.items.kpiUnits}
                            value={formatInteger(holdingsTotals.totalUnits)}
                            className="py-3!"
                        />
                    </div>

                    <section className="neu-card flex min-w-0 flex-col py-4 xl:flex-1">
                        <div className="mb-2 flex flex-wrap items-end gap-x-8 gap-y-3">
                            <SectionHeader
                                number="01"
                                className="mb-0! gap-y-1 xl:flex-col xl:items-start"
                                title={copy.items.sectionTable}
                                meta={
                                    <>
                                        <MarketLabel market={activeTableMarket} />
                                        {pagination.startIndex > 0 && (
                                            <span>
                                                {copy.registros.pageRangeMeta(
                                                    pagination.startIndex,
                                                    pagination.endIndex,
                                                    pagination.totalCount,
                                                )}
                                            </span>
                                        )}
                                    </>
                                }
                            />

                            <div className="flex flex-wrap items-end gap-4">
                                <div className="w-full md:w-72">
                                    <TextField
                                        label={copy.items.searchLabel}
                                        type="search"
                                        value={searchQuery}
                                        placeholder={copy.items.searchPlaceholder}
                                        onChange={event => handleSearchChange(event.currentTarget.value)}
                                    />
                                </div>

                                {query.market === "all" && (
                                    <div>
                                        <SegmentedControl
                                            label={copy.items.tableMarketSelectorLabel}
                                            options={TABLE_MARKET_OPTIONS}
                                            value={activeTableMarket}
                                            onChange={handleTableMarketChange}
                                        />
                                    </div>
                                )}

                                <div className="xl:hidden">
                                    <Select
                                        label={copy.items.sortFieldLabel}
                                        options={holdingsColumns.map(({ key, header }) => ({
                                            value: key,
                                            label: header,
                                        }))}
                                        value={sortKey}
                                        onChange={event =>
                                            handleSortChange(event.currentTarget.value as ItemsSortKey, sortDir)
                                        }
                                    />
                                </div>

                                <Button
                                    variant="secondary"
                                    size="sm"
                                    className="xl:hidden"
                                    onClick={() => handleSortChange(sortKey, sortDir === "asc" ? "desc" : "asc")}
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

                        <div ref={setRowsArea} className="flex flex-col xl:min-h-60 xl:flex-1 xl:basis-0">
                            <DataTable
                                columns={holdingsColumns}
                                rows={pageRows}
                                rowKey={row => String(row.itemId)}
                                caption={copy.items.tableCaption(copy.common.markets[activeTableMarket])}
                                sortKey={sortKey}
                                sortDirection={sortDir}
                                onSortChange={(nextKey, nextDir) => handleSortChange(nextKey as ItemsSortKey, nextDir)}
                                stackedBreakpoint="xl"
                                className="xl:relative xl:min-h-0 xl:overflow-y-hidden xl:[&_td]:py-0 xl:[&_td:first-child]:w-[30%] xl:[&_td:first-child]:max-w-0 [&_th]:whitespace-nowrap max-xl:[&_thead]:invisible"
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

                            <Pagination
                                label={copy.items.sectionTable}
                                pagination={pagination}
                                disabled={!hydrated}
                                onPageChange={page => setFirstIndex((page - 1) * rowsPerPage)}
                            />
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
