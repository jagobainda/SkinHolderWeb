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
    SegmentedControl,
    Value,
    type DataTableColumn,
    type FilterValues,
} from "../../ui/index.ts";
import { getVisibleMarkets } from "../../../lib/markets.ts";
import { computePagination, getTotalNullReason, pageSizeOptions } from "./mappers.ts";

export interface RegistrosSectionProps {
    initialData: RegistrosPageDto;
    initialMarket: MarketFilter;
    initialRange: Range;
    initialPage: number;
    initialPageSize: number;
}

type RegistrosFilterQuery = {
    market: MarketFilter;
    range: Range;
    page: number;
    pageSize: number;
};

function isModifiedClick(event: MouseEvent<HTMLAnchorElement>): boolean {
    return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
}

function getChangeNullReason(market: Market, hasPrevious: boolean): string {
    if (!hasPrevious) return copy.registros.nullReasons.noPreviousRegistro;
    if (market === "gamerpay") return copy.registros.nullReasons.gamerpayClosed;
    return copy.registros.nullReasons.missingComparisonTotal;
}

export function RegistrosSection({
    initialData,
    initialMarket,
    initialRange,
    initialPage,
    initialPageSize,
}: RegistrosSectionProps) {
    const hydrated = useHydrated();

    const { data, query, setQuery, status, error, retry } = useFilteredData<RegistrosPageDto, RegistrosFilterQuery>(
        "/api/stats/registros",
        {
            market: initialMarket,
            range: initialRange,
            page: initialPage,
            pageSize: initialPageSize,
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
            pageSize: query.pageSize,
        });
    };

    const handlePageSizeChange = (value: string) => {
        setQuery({ ...query, page: 1, pageSize: Number(value) });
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
        <div>
            <FilterBar
                values={{ market: query.market, range: query.range }}
                showMarket
                showRange
                onChange={hydrated ? handleFilterChange : undefined}
                buildHref={hydrated ? undefined : patch => buildPageHref("/registros", query, { ...patch, page: 1 })}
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
                            <section className="mb-8">
                                <SectionHeader
                                    number="01"
                                    title={copy.registros.sectionOverview}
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

                                <div className="swiss-grid items-end gap-y-5">
                                    <div className="col-span-12 sm:col-span-4">
                                        <Kpi
                                            label={copy.registros.totalCountLabel}
                                            value={formatInteger(data.totalCount)}
                                        />
                                    </div>

                                    <div className="col-span-12 flex flex-wrap items-center gap-4 pb-5 sm:col-span-4">
                                        {visibleMarkets.map(market => (
                                            <MarketLabel key={market} market={market} />
                                        ))}
                                    </div>

                                    <div className="col-span-12 flex justify-start pb-4 sm:col-span-4 sm:justify-end">
                                        {hydrated ? (
                                            <SegmentedControl
                                                label={copy.registros.pageSizeLabel}
                                                options={pageSizeOptions(query.pageSize).map(size => ({
                                                    value: String(size),
                                                    label: String(size),
                                                }))}
                                                value={String(query.pageSize)}
                                                onChange={handlePageSizeChange}
                                            />
                                        ) : (
                                            <div
                                                role="group"
                                                aria-label={copy.registros.pageSizeLabel}
                                                className="flex flex-col gap-1.5"
                                            >
                                                <span className="text-[11px] font-bold tracking-[0.03em] text-muted uppercase">
                                                    {copy.registros.pageSizeLabel}
                                                </span>
                                                <div className="inline-flex border border-rule bg-surface">
                                                    {pageSizeOptions(query.pageSize).map(size => {
                                                        const active = size === query.pageSize;
                                                        return (
                                                            <a
                                                                key={size}
                                                                href={buildPageHref("/registros", query, {
                                                                    page: 1,
                                                                    pageSize: size,
                                                                })}
                                                                aria-current={active ? "true" : undefined}
                                                                className={`tnum inline-flex min-h-11 items-center px-3.5 py-2 text-[13px] no-underline transition-colors ${
                                                                    active
                                                                        ? "bg-accent font-bold text-on-accent"
                                                                        : "font-medium text-ink hover:bg-paper"
                                                                }`}
                                                            >
                                                                {size}
                                                            </a>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </section>

                            <section>
                                <SectionHeader
                                    number="02"
                                    title={copy.registros.sectionTable}
                                    meta={copy.registros.pageIndicator(pagination.page, pagination.totalPages)}
                                />

                                {showOutOfRangePage ? (
                                    <EmptyState
                                        title={copy.registros.emptyPageTitle}
                                        description={copy.registros.emptyPageDescription}
                                        action={
                                            <a
                                                href={buildPageHref("/registros", query, { page: 1 })}
                                                onClick={event => handlePageNavigate(event, 1)}
                                                className="inline-flex min-h-11 items-center border border-rule-strong bg-surface px-4 text-[13px] font-semibold text-ink no-underline hover:bg-paper"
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
                                        />

                                        {pagination.totalPages > 1 && (
                                            <nav
                                                aria-label={copy.registros.paginationLabel}
                                                className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-5"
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
                                                                className="inline-flex min-h-11 items-center border border-rule bg-surface px-3.5 text-[13px] font-semibold text-ink no-underline transition-colors hover:border-rule-strong hover:bg-paper"
                                                            >
                                                                {copy.registros.previousPage}
                                                            </a>
                                                        ) : (
                                                            <span
                                                                aria-disabled="true"
                                                                className="inline-flex min-h-11 items-center border border-rule bg-paper px-3.5 text-[13px] font-semibold text-muted opacity-50"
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
                                                                    className={`tnum inline-flex min-h-11 min-w-11 items-center justify-center border px-3 text-[13px] no-underline transition-colors ${
                                                                        entry === pagination.page
                                                                            ? "border-accent bg-accent font-bold text-on-accent"
                                                                            : "border-rule bg-surface font-semibold text-ink hover:border-rule-strong hover:bg-paper"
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
                                                                className="inline-flex min-h-11 items-center border border-rule bg-surface px-3.5 text-[13px] font-semibold text-ink no-underline transition-colors hover:border-rule-strong hover:bg-paper"
                                                            >
                                                                {copy.registros.nextPage}
                                                            </a>
                                                        ) : (
                                                            <span
                                                                aria-disabled="true"
                                                                className="inline-flex min-h-11 items-center border border-rule bg-paper px-3.5 text-[13px] font-semibold text-muted opacity-50"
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
