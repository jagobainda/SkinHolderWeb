import { useMemo, type MouseEvent } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import type { Market, MarketFilter, RegistroStatsDto, RegistrosPageDto } from "../../../lib/api/types.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { copy } from "../../../lib/copy.ts";
import { buildPageHref, type Range } from "../../../lib/filters.ts";
import { formatDateTime, formatInteger } from "../../../lib/format.ts";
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
    SectionHeader,
    Value,
    type DataTableColumn,
    type FilterValues,
} from "../../ui/index.ts";
import { getVisibleMarkets } from "../../../lib/markets.ts";
import { computePagination, getTotalNullReason, REGISTROS_PAGE_SIZE } from "./mappers.ts";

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
};

function isModifiedClick(event: MouseEvent<HTMLAnchorElement>): boolean {
    return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
}

function getChangeNullReason(market: Market, hasPrevious: boolean): string {
    if (!hasPrevious) return copy.registros.nullReasons.noPreviousRegistro;
    if (market === "gamerpay") return copy.registros.nullReasons.gamerpayClosed;
    return copy.registros.nullReasons.missingComparisonTotal;
}

export function RegistrosSection({ initialData, initialMarket, initialRange, initialPage }: RegistrosSectionProps) {
    const hydrated = useHydrated();

    const { data, query, setQuery, status, error, retry } = useFilteredData<RegistrosPageDto, RegistrosFilterQuery>(
        `/api/stats/registros?pageSize=${REGISTROS_PAGE_SIZE}`,
        {
            market: initialMarket,
            range: initialRange,
            page: initialPage,
        },
        initialData,
    );

    const visibleMarkets = useMemo(() => getVisibleMarkets(query.market), [query.market]);
    const pagination = useMemo(
        () => computePagination(data.page, data.pageSize, data.totalCount),
        [data.page, data.pageSize, data.totalCount],
    );

    const handleFilterChange = (patch: Partial<FilterValues>) => {
        setQuery({
            market: (patch.market ?? query.market) as MarketFilter,
            range: (patch.range ?? query.range) as Range,
            page: 1,
        });
    };

    const handlePageNavigate = (event: MouseEvent<HTMLAnchorElement>, targetPage: number) => {
        if (!hydrated || isModifiedClick(event)) return;
        event.preventDefault();
        setQuery(prev => ({ ...prev, page: targetPage }));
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
                    <Value value={row.totals[market] ?? null} format="money" nullReason={getTotalNullReason(market)} />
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
                                nullReason={getChangeNullReason(market, row.previous !== null)}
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
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <FilterBar
                values={{ market: query.market, range: query.range }}
                showMarket
                showRange
                className="mb-4!"
                onChange={hydrated ? handleFilterChange : undefined}
                buildHref={hydrated ? undefined : patch => buildPageHref("/registros", query, { ...patch, page: 1 })}
            />

            {error && (
                <ErrorState
                    title={copy.common.errorDefaultTitle}
                    description={error.message}
                    onRetry={retry}
                    className="mb-4"
                />
            )}

            {!error && (
                <div
                    aria-busy={status === "loading" ? "true" : undefined}
                    className={`flex min-h-0 flex-1 flex-col ${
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
                                        onClick={() => setQuery({ ...query, range: "all", page: 1 })}
                                    >
                                        {copy.registros.showAllRange}
                                    </Button>
                                ) : (
                                    <ArrowLink href={buildPageHref("/registros", query, { range: "all", page: 1 })}>
                                        {copy.registros.showAllRange}
                                    </ArrowLink>
                                )
                            }
                        />
                    ) : (
                        <>
                            <section className="neu-card mb-4 flex flex-wrap items-center gap-x-8 gap-y-3 py-4">
                                <SectionHeader number="01" title={copy.registros.sectionOverview} className="mb-0!" />
                                <Kpi
                                    label={copy.registros.totalCountLabel}
                                    value={formatInteger(data.totalCount)}
                                    className="py-3!"
                                />
                                <div className="flex flex-wrap items-center gap-4">
                                    {visibleMarkets.map(market => (
                                        <MarketLabel key={market} market={market} />
                                    ))}
                                </div>
                            </section>

                            <section className="neu-card min-h-0 py-4">
                                <SectionHeader
                                    number="02"
                                    title={copy.registros.sectionTable}
                                    className="mb-3!"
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
                                            <a
                                                href={buildPageHref("/registros", query, { page: 1 })}
                                                onClick={event => handlePageNavigate(event, 1)}
                                                className="neu-press inline-flex min-h-11 items-center rounded-control px-5 text-[13px] font-semibold text-ink no-underline"
                                            >
                                                {copy.registros.goToFirstPage}
                                            </a>
                                        }
                                    />
                                ) : (
                                    <>
                                        <DataTable
                                            key={query.market}
                                            columns={columns}
                                            rows={data.items}
                                            rowKey={row => String(row.registro.registroId)}
                                            caption={copy.registros.tableCaption}
                                            className="md:[&_td]:py-0"
                                        />

                                        {pagination.totalPages > 1 && (
                                            <nav
                                                aria-label={copy.registros.paginationLabel}
                                                className="mt-2 flex flex-wrap items-center justify-between gap-4"
                                            >
                                                <span className="tnum text-[12px] text-muted">
                                                    {copy.registros.pageIndicator(
                                                        pagination.page,
                                                        pagination.totalPages,
                                                    )}
                                                </span>

                                                <ul className="m-0 flex list-none flex-wrap items-center gap-1 p-0">
                                                    <li>
                                                        {pagination.hasPrevious ? (
                                                            <a
                                                                href={buildPageHref("/registros", query, {
                                                                    page: pagination.page - 1,
                                                                })}
                                                                onClick={event =>
                                                                    handlePageNavigate(event, pagination.page - 1)
                                                                }
                                                                className="neu-press inline-flex min-h-11 items-center rounded-full px-4 text-[13px] font-semibold text-ink no-underline"
                                                            >
                                                                {copy.registros.previousPage}
                                                            </a>
                                                        ) : (
                                                            <span
                                                                aria-disabled="true"
                                                                className="neu-press inline-flex min-h-11 items-center rounded-full px-4 text-[13px] font-semibold"
                                                            >
                                                                {copy.registros.previousPage}
                                                            </span>
                                                        )}
                                                    </li>

                                                    {pagination.visiblePages.map((entry, idx) =>
                                                        entry === "ellipsis" ? (
                                                            <li key={`ellipsis-${idx}`} aria-hidden="true">
                                                                <span className="inline-flex min-h-11 items-center px-2 text-[13px] text-muted">
                                                                    …
                                                                </span>
                                                            </li>
                                                        ) : (
                                                            <li key={entry}>
                                                                <a
                                                                    href={buildPageHref("/registros", query, {
                                                                        page: entry,
                                                                    })}
                                                                    aria-current={
                                                                        entry === pagination.page ? "page" : undefined
                                                                    }
                                                                    onClick={event => handlePageNavigate(event, entry)}
                                                                    className={`tnum neu-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-[13px] no-underline ${
                                                                        entry === pagination.page
                                                                            ? "font-bold"
                                                                            : "font-semibold text-ink"
                                                                    }`}
                                                                >
                                                                    {entry}
                                                                </a>
                                                            </li>
                                                        ),
                                                    )}

                                                    <li>
                                                        {pagination.hasNext ? (
                                                            <a
                                                                href={buildPageHref("/registros", query, {
                                                                    page: pagination.page + 1,
                                                                })}
                                                                onClick={event =>
                                                                    handlePageNavigate(event, pagination.page + 1)
                                                                }
                                                                className="neu-press inline-flex min-h-11 items-center rounded-full px-4 text-[13px] font-semibold text-ink no-underline"
                                                            >
                                                                {copy.registros.nextPage}
                                                            </a>
                                                        ) : (
                                                            <span
                                                                aria-disabled="true"
                                                                className="neu-press inline-flex min-h-11 items-center rounded-full px-4 text-[13px] font-semibold"
                                                            >
                                                                {copy.registros.nextPage}
                                                            </span>
                                                        )}
                                                    </li>
                                                </ul>
                                            </nav>
                                        )}
                                    </>
                                )}
                            </section>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
