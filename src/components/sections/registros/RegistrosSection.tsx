import { useEffect, useEffectEvent, useMemo, useRef } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import { MAX_PAGE_SIZE } from "../../../lib/api/queries.ts";
import type { MarketFilter, RegistroStatsDto, RegistrosPageDto } from "../../../lib/api/types.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { useGridPageSize } from "../../../lib/client/use-grid-page-size.ts";
import { copy } from "../../../lib/copy.ts";
import { buildPageHref, type Range } from "../../../lib/filters.ts";
import { formatDateTime, formatInteger } from "../../../lib/format.ts";
import {
    computePagination,
    DEFAULT_GRID_PAGE_SIZE as REGISTROS_PAGE_SIZE,
    pageContaining,
} from "../../../lib/pagination.ts";
import {
    ArrowLink,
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
    Value,
    type DataTableColumn,
    type FilterValues,
} from "../../ui/index.ts";
import { getVisibleMarkets } from "../../../lib/markets.ts";

export interface RegistrosSectionProps {
    initialData: RegistrosPageDto;
    initialMarket: MarketFilter;
    initialRange: Range;
    initialPage: number;
}

type RegistrosFilterQuery = {
    market: MarketFilter;
    range: Range;
    page: number;
    pageSize: number;
};

function getChangeNullReason(hasPrevious: boolean): string {
    if (!hasPrevious) return copy.registros.nullReasons.noPreviousRegistro;
    return copy.registros.nullReasons.missingComparisonTotal;
}

export function RegistrosSection({ initialData, initialMarket, initialRange, initialPage }: RegistrosSectionProps) {
    const hydrated = useHydrated();
    const firstIndex = useRef((initialPage - 1) * REGISTROS_PAGE_SIZE);

    const { data, query, setQuery, status, error, retry } = useFilteredData<RegistrosPageDto, RegistrosFilterQuery>(
        "/api/stats/registros",
        {
            market: initialMarket,
            range: initialRange,
            page: initialPage,
            pageSize: REGISTROS_PAGE_SIZE,
        },
        initialData,
    );
    const { rowsPerPage, setRowsArea } = useGridPageSize(data.totalCount, data.pageSize, MAX_PAGE_SIZE);
    const currentFilters = { market: query.market, range: query.range };

    const visibleMarkets = useMemo(() => getVisibleMarkets(query.market), [query.market]);
    const pagination = useMemo(
        () => computePagination(data.page, data.pageSize, data.totalCount),
        [data.page, data.pageSize, data.totalCount],
    );

    const resize = useEffectEvent(() => {
        const page = pageContaining(firstIndex.current, rowsPerPage, data.totalCount);
        setQuery({ ...query, page, pageSize: rowsPerPage }, false);
    });

    const hasRows = data.items.length > 0;
    useEffect(() => {
        if (hydrated && hasRows && rowsPerPage !== query.pageSize) resize();
    }, [hydrated, hasRows, rowsPerPage, query.pageSize]);

    const handleFilterChange = (patch: Partial<FilterValues>) => {
        firstIndex.current = 0;
        const filters = {
            market: (patch.market ?? query.market) as MarketFilter,
            range: (patch.range ?? query.range) as Range,
            page: 1,
        };
        setQuery({ ...filters, pageSize: query.pageSize }, filters);
    };

    const staticPage = (page: number) =>
        pageContaining((page - 1) * data.pageSize, REGISTROS_PAGE_SIZE, data.totalCount);

    const handlePageChange = (page: number) => {
        firstIndex.current = (page - 1) * data.pageSize;
        const { market, range } = query;
        setQuery(
            { ...query, page: pageContaining(firstIndex.current, query.pageSize, data.totalCount) },
            { market, range, page: staticPage(page) },
        );
    };

    const columns = useMemo<DataTableColumn<RegistroStatsDto>[]>(() => {
        const cols: DataTableColumn<RegistroStatsDto>[] = [
            {
                key: "registro",
                header: copy.registros.colRegistro,
                render: row => (
                    <div className="flex flex-col gap-0.5">
                        <a
                            href={`/registros/${row.registro.registroId}`}
                            className="tnum font-semibold text-ink underline decoration-rule-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                        >
                            {formatDateTime(row.registro.date)}
                        </a>
                        <span className="tnum text-[11px] text-muted">#{row.registro.registroId}</span>
                    </div>
                ),
            },
            {
                key: "previous",
                header: copy.registros.colPrevious,
                render: row =>
                    row.previous ? (
                        <div className="flex flex-col gap-0.5">
                            <a
                                href={`/registros/${row.previous.baseline.registroId}`}
                                className="tnum text-[13px] text-ink-soft no-underline hover:text-accent"
                            >
                                {formatDateTime(row.previous.baseline.date)}
                            </a>
                            <span className="tnum text-[11px] text-muted">#{row.previous.baseline.registroId}</span>
                        </div>
                    ) : (
                        <span className="text-[12px] text-muted">{copy.registros.firstRegistroLabel}</span>
                    ),
            },
        ];

        for (const market of visibleMarkets) {
            const marketName = copy.common.markets[market];
            cols.push({
                key: `${market}-total`,
                header: copy.registros.colTotal(marketName),
                numeric: true,
                render: row => (
                    <Value
                        value={row.totals[market] ?? null}
                        format="money"
                        nullReason={copy.registros.nullReasons.missingTotal}
                    />
                ),
            });
            cols.push({
                key: `${market}-change`,
                header: copy.registros.colChange(marketName),
                numeric: true,
                render: row => {
                    const change = row.previous?.markets[market] ?? null;
                    if (!change) {
                        return (
                            <Value
                                value={null}
                                format="points"
                                nullReason={getChangeNullReason(row.previous !== null)}
                            />
                        );
                    }
                    return (
                        <div className="flex flex-col items-end gap-0.5">
                            <Delta
                                value={change.percent}
                                kind="points"
                                nullReason={copy.registros.nullReasons.zeroBase}
                            />
                            <Value value={change.absolute} format="signedMoney" className="text-[12px] text-muted" />
                        </div>
                    );
                },
            });
        }

        cols.push({
            key: "detail",
            header: copy.registros.colDetail,
            align: "right",
            render: row => (
                <ArrowLink href={`/registros/${row.registro.registroId}`}>{copy.registros.viewDetail}</ArrowLink>
            ),
        });

        return cols;
    }, [visibleMarkets]);

    const showEmptyPortfolio = data.totalCount === 0 && query.range === "all";
    const showEmptyRange = data.totalCount === 0 && query.range !== "all";
    const showOutOfRangePage = data.totalCount > 0 && data.items.length === 0;

    return (
        <div className="flex min-w-0 flex-1 flex-col">
            <FilterBar
                values={{ market: query.market, range: query.range }}
                showMarket
                showRange
                onChange={hydrated ? handleFilterChange : undefined}
                buildHref={
                    hydrated ? undefined : patch => buildPageHref("/registros", currentFilters, { ...patch, page: 1 })
                }
            />

            {error && <ErrorState title={copy.common.errorDefaultTitle} description={error.message} onRetry={retry} />}

            {!error && (
                <div
                    aria-busy={status === "loading" ? "true" : undefined}
                    className={`flex flex-1 flex-col gap-section ${
                        status === "loading"
                            ? "opacity-60 transition-opacity duration-150 motion-reduce:transition-none"
                            : ""
                    }`}
                >
                    {status === "loading" && (
                        <p role="status" className="sr-only">
                            {copy.common.loading}
                        </p>
                    )}

                    {showEmptyPortfolio ? (
                        <EmptyState title={copy.registros.emptyTitle} description={copy.registros.emptyDescription} />
                    ) : showEmptyRange ? (
                        <EmptyState
                            title={copy.registros.emptyRangeTitle}
                            description={copy.registros.emptyRangeDescription}
                            action={
                                hydrated ? (
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => handleFilterChange({ range: "all" })}
                                    >
                                        {copy.registros.showAllRange}
                                    </Button>
                                ) : (
                                    <ArrowLink
                                        href={buildPageHref("/registros", currentFilters, { range: "all", page: 1 })}
                                    >
                                        {copy.registros.showAllRange}
                                    </ArrowLink>
                                )
                            }
                        />
                    ) : (
                        <>
                            <section className="neu-card flex flex-wrap items-center gap-x-8 gap-y-3 py-4">
                                <SectionHeader number="01" title={copy.registros.sectionOverview} className="mb-0!" />
                                <Kpi
                                    label={copy.registros.totalCountLabel}
                                    value={formatInteger(data.totalCount)}
                                    className="py-2!"
                                />
                                <div className="flex flex-wrap items-center gap-4">
                                    {visibleMarkets.map(market => (
                                        <MarketLabel key={market} market={market} />
                                    ))}
                                </div>
                            </section>

                            <section className="neu-card flex min-w-0 flex-col py-4 xl:flex-1">
                                <SectionHeader
                                    number="02"
                                    title={copy.registros.sectionTable}
                                    className="mb-2!"
                                    meta={
                                        pagination.startIndex > 0
                                            ? copy.registros.pageRangeMeta(
                                                  pagination.startIndex,
                                                  pagination.endIndex,
                                                  pagination.totalCount,
                                              )
                                            : undefined
                                    }
                                />

                                {showOutOfRangePage ? (
                                    <EmptyState
                                        title={copy.registros.emptyPageTitle}
                                        description={copy.registros.emptyPageDescription}
                                        action={
                                            hydrated ? (
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    onClick={() => handlePageChange(1)}
                                                >
                                                    {copy.registros.goToFirstPage}
                                                </Button>
                                            ) : (
                                                <ArrowLink
                                                    href={buildPageHref("/registros", currentFilters, { page: 1 })}
                                                >
                                                    {copy.registros.goToFirstPage}
                                                </ArrowLink>
                                            )
                                        }
                                    />
                                ) : (
                                    <div
                                        ref={hydrated ? setRowsArea : undefined}
                                        className={
                                            hydrated ? "flex flex-col xl:min-h-60 xl:flex-1 xl:basis-0" : undefined
                                        }
                                    >
                                        <DataTable
                                            columns={columns}
                                            rows={data.items}
                                            rowKey={row => String(row.registro.registroId)}
                                            caption={copy.registros.tableCaption}
                                            stackedBreakpoint="xl"
                                            className={
                                                hydrated
                                                    ? "xl:relative xl:min-h-0 xl:overflow-y-hidden xl:[&_td]:py-0"
                                                    : "xl:relative xl:[&_td]:py-0"
                                            }
                                        />
                                        <Pagination
                                            label={copy.registros.paginationLabel}
                                            pagination={pagination}
                                            href={page =>
                                                buildPageHref("/registros", currentFilters, { page: staticPage(page) })
                                            }
                                            onPageChange={hydrated ? handlePageChange : undefined}
                                        />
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
