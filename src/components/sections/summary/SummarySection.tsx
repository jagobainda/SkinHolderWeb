import { useEffect, useMemo, useRef, useState } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import { LineChart, Sparkline } from "../../charts/index.ts";
import {
    ApproxIndicator,
    ArrowLink,
    Badge,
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
import type { EvolutionDto, MarketFilter, StatsSummaryDto } from "../../../lib/api/types.ts";
import { ClientApiError, fetchApi } from "../../../lib/client/api.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { copy } from "../../../lib/copy.ts";
import { buildEvolutionLineSeries, buildEvolutionReferenceLines } from "../evolution/evolution-data.ts";
import { buildPageHref, rangeToDates, type Range } from "../../../lib/filters.ts";
import { formatDate, formatDateTime, formatMoney } from "../../../lib/format.ts";
import { getOrderedMarkets, MARKET_CHART_TOKEN } from "../../../lib/markets.ts";
import {
    buildSummaryChangeRows,
    buildSummaryMarketRows,
    resolveHeroMetric,
    type SummaryChangeRow,
    type SummaryMarketRow,
} from "./summary-data.ts";

export type SummaryFilterQuery = {
    market: MarketFilter;
    range: Range;
};

export interface SummarySectionProps {
    initialSummary: StatsSummaryDto | null;
    initialEvolution: EvolutionDto | null;
    initialQuery: SummaryFilterQuery;
    initialError?: string | null;
}

function RegistroLink({ registroId, date }: { registroId: number; date: string }) {
    return (
        <a
            href={`/registros/${registroId}`}
            className="tnum inline-flex min-h-8 items-center gap-1.5 text-[13px] font-semibold text-ink underline decoration-rule-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
        >
            <span>#{registroId}</span>
            <span className="font-medium text-muted">· {formatDateTime(date)}</span>
        </a>
    );
}

function ChangePair({
    absolute,
    percent,
    nullReason,
    approx = false,
    approxReason,
}: {
    absolute: number | null;
    percent: number | null;
    nullReason: string;
    approx?: boolean;
    approxReason?: string;
}) {
    if (absolute === null) {
        return <Delta value={null} kind="points" nullReason={nullReason} />;
    }

    return (
        <div className="inline-flex flex-col items-end gap-0.5">
            <div className="inline-flex items-center gap-1.5">
                {approx && <ApproxIndicator reason={approxReason} />}
                <Delta value={percent} kind="points" nullReason={copy.summary.nullReasons.zeroBase} />
            </div>
            <Value value={absolute} format="signedMoney" className="text-[12px] text-muted" />
        </div>
    );
}

export function SummarySection({
    initialSummary,
    initialEvolution,
    initialQuery,
    initialError = null,
}: SummarySectionProps) {
    const hydrated = useHydrated();
    const {
        data: loadedSummary,
        query,
        setQuery,
        status: summaryStatus,
        error: summaryError,
        retry: retrySummary,
    } = useFilteredData<StatsSummaryDto | null, SummaryFilterQuery>("/api/stats/summary", initialQuery, initialSummary);
    const summary = summaryError ? null : loadedSummary;

    const [evolutionState, setEvolutionState] = useState<{
        data: EvolutionDto | null;
        status: "idle" | "loading" | "error";
        error: string | null;
    }>({
        data: initialEvolution,
        status: "idle",
        error: null,
    });
    const evolutionControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        return () => evolutionControllerRef.current?.abort();
    }, []);

    function loadEvolution(nextQuery: SummaryFilterQuery) {
        evolutionControllerRef.current?.abort();
        const controller = new AbortController();
        evolutionControllerRef.current = controller;
        setEvolutionState(current => ({ ...current, status: "loading", error: null }));

        const apiQuery = { market: nextQuery.market, ...rangeToDates(nextQuery.range) };
        void fetchApi<EvolutionDto>("/api/stats/evolution", {
            query: apiQuery,
            signal: controller.signal,
        }).then(
            data => {
                if (!controller.signal.aborted) {
                    setEvolutionState({ data, status: "idle", error: null });
                }
            },
            (error: unknown) => {
                if (controller.signal.aborted) return;
                const message = error instanceof ClientApiError ? error.message : copy.summary.error.evolutionFallback;
                setEvolutionState({ data: null, status: "error", error: message });
            },
        );
    }

    function handleFilterChange(patch: Partial<FilterValues>) {
        const nextQuery: SummaryFilterQuery = {
            market: (patch.market ?? query.market) as MarketFilter,
            range: (patch.range ?? query.range) as Range,
        };
        setQuery(nextQuery);
        loadEvolution(nextQuery);
    }

    function handleRetryAll() {
        retrySummary();
        loadEvolution(query);
    }

    const activeError = summaryError?.message ?? (summary === null ? initialError : null);
    const isLoading = summaryStatus === "loading";
    const evolutionHref = buildPageHref("/evolucion", { market: query.market, range: query.range }, {});
    const resetRangeHref = buildPageHref("/", query, { range: "all" });

    const markets = useMemo(() => (summary ? getOrderedMarkets(summary.markets) : []), [summary]);
    const hero = useMemo(() => (summary ? resolveHeroMetric(summary, query.market) : null), [summary, query.market]);
    const marketRows = useMemo(
        () => (summary ? buildSummaryMarketRows(summary, evolutionState.data) : []),
        [summary, evolutionState.data],
    );
    const changeRows = useMemo(() => (summary ? buildSummaryChangeRows(summary, markets) : []), [summary, markets]);
    const lineSeries = useMemo(
        () => (evolutionState.data ? buildEvolutionLineSeries(evolutionState.data, markets) : []),
        [evolutionState.data, markets],
    );
    const referenceLines = useMemo(
        () => (evolutionState.data ? buildEvolutionReferenceLines(evolutionState.data) : []),
        [evolutionState.data],
    );

    const marketColumns = useMemo<DataTableColumn<SummaryMarketRow>[]>(
        () => [
            {
                key: "market",
                header: copy.summary.marketsTable.columns.market,
                render: row => (
                    <div className="inline-flex flex-wrap items-center gap-2">
                        <MarketLabel market={row.market} />
                        {row.isBest && <Badge variant="accent">{copy.summary.hero.bestMarketBadge}</Badge>}
                    </div>
                ),
            },
            {
                key: "trend",
                header: copy.summary.marketsTable.columns.trend,
                render: row => (
                    <Sparkline
                        values={row.sparkline}
                        label={`${copy.summary.marketsTable.sparklineLabel} ${copy.common.markets[row.market]}`}
                        colorToken={MARKET_CHART_TOKEN[row.market]}
                        area
                        formatValue={formatMoney}
                    />
                ),
            },
            {
                key: "value",
                header: copy.summary.marketsTable.columns.value,
                numeric: true,
                emphasis: true,
                sortable: true,
                sortValue: row => row.value,
                render: row => <Value value={row.value} format="money" nullReason={row.valueNullReason} />,
            },
            {
                key: "profitLoss",
                header: copy.summary.marketsTable.columns.profitLoss,
                numeric: true,
                sortable: true,
                sortValue: row => row.profitLoss?.percent ?? row.profitLoss?.absolute ?? null,
                render: row => (
                    <ChangePair
                        absolute={row.profitLoss?.absolute ?? null}
                        percent={row.profitLoss?.percent ?? null}
                        nullReason={row.valueNullReason}
                        approx={Boolean(summary?.profitLossIsApproximation)}
                        approxReason={copy.summary.hero.profitLossApproxReason}
                    />
                ),
            },
            {
                key: "maximum",
                header: copy.summary.marketsTable.columns.maximum,
                numeric: true,
                sortable: true,
                sortValue: row => row.maximum?.value ?? null,
                render: row =>
                    row.maximum ? (
                        <div className="inline-flex flex-col items-end gap-0.5">
                            <Value value={row.maximum.value} format="money" className="font-semibold text-ink" />
                            <a
                                href={`/registros/${row.maximum.registro.registroId}`}
                                className="tnum text-[12px] text-muted underline decoration-rule underline-offset-2 transition-colors hover:text-accent hover:decoration-accent"
                            >
                                {formatDate(row.maximum.registro.date)} · #{row.maximum.registro.registroId}
                            </a>
                        </div>
                    ) : (
                        <Value value={null} format="money" nullReason={copy.summary.nullReasons.missingExtreme} />
                    ),
            },
            {
                key: "minimum",
                header: copy.summary.marketsTable.columns.minimum,
                numeric: true,
                sortable: true,
                sortValue: row => row.minimum?.value ?? null,
                render: row =>
                    row.minimum ? (
                        <div className="inline-flex flex-col items-end gap-0.5">
                            <Value value={row.minimum.value} format="money" className="font-semibold text-ink" />
                            <a
                                href={`/registros/${row.minimum.registro.registroId}`}
                                className="tnum text-[12px] text-muted underline decoration-rule underline-offset-2 transition-colors hover:text-accent hover:decoration-accent"
                            >
                                {formatDate(row.minimum.registro.date)} · #{row.minimum.registro.registroId}
                            </a>
                        </div>
                    ) : (
                        <Value value={null} format="money" nullReason={copy.summary.nullReasons.missingExtreme} />
                    ),
            },
            {
                key: "drawdown",
                header: copy.summary.marketsTable.columns.drawdown,
                numeric: true,
                sortable: true,
                sortValue: row => row.drawdown?.percent ?? null,
                render: row => (
                    <ChangePair
                        absolute={row.drawdown?.absolute ?? null}
                        percent={row.drawdown?.percent ?? null}
                        nullReason={copy.summary.nullReasons.noDrawdown}
                    />
                ),
            },
        ],
        [summary?.profitLossIsApproximation],
    );

    const changeColumns = useMemo<DataTableColumn<SummaryChangeRow>[]>(() => {
        const base: DataTableColumn<SummaryChangeRow>[] = [
            {
                key: "period",
                header: copy.summary.changesTable.columns.period,
                render: row => <span className="font-semibold text-ink">{row.label}</span>,
            },
            {
                key: "baseline",
                header: copy.summary.changesTable.columns.baseline,
                render: row =>
                    row.baseline ? (
                        <RegistroLink registroId={row.baseline.registroId} date={row.baseline.date} />
                    ) : (
                        <Value value={null} format="datetime" nullReason={row.baselineNullReason} />
                    ),
            },
        ];

        for (const market of markets) {
            base.push({
                key: market,
                header: copy.common.markets[market],
                numeric: true,
                render: row => {
                    const cell = row.markets[market];
                    return (
                        <ChangePair
                            absolute={cell?.change?.absolute ?? null}
                            percent={cell?.change?.percent ?? null}
                            nullReason={cell?.nullReason ?? copy.summary.nullReasons.missingChangeValue}
                        />
                    );
                },
            });
        }

        return base;
    }, [markets]);

    const heroLabel = useMemo(() => {
        if (!hero) return copy.summary.hero.bestMarketLabel;
        if (hero.kind === "selected" && hero.primaryMarket) {
            return `${copy.summary.hero.selectedMarketLabel} ${copy.common.markets[hero.primaryMarket]}`;
        }
        if (hero.kind === "tied") return copy.summary.hero.tiedBestMarketsLabel;
        return copy.summary.hero.bestMarketLabel;
    }, [hero]);

    const chartStatus =
        evolutionState.status === "error"
            ? "error"
            : evolutionState.status === "loading" && !evolutionState.data
              ? "loading"
              : lineSeries.some(s => s.points.some(p => p.y !== null))
                ? "ready"
                : "empty";

    const isEmpty = summary !== null && summary.registroCount === 0;

    return (
        <div>
            <FilterBar
                values={query}
                showMarket
                showRange
                onChange={hydrated ? handleFilterChange : undefined}
                buildHref={patch => buildPageHref("/", query, patch)}
            />

            {isLoading && (
                <p role="status" aria-live="polite" className="mb-4 text-[12px] font-semibold text-muted">
                    {copy.summary.updating}
                </p>
            )}

            {activeError && (
                <div className="mb-8">
                    <ErrorState
                        title={copy.summary.error.title}
                        description={activeError}
                        onRetry={hydrated ? handleRetryAll : undefined}
                    />
                </div>
            )}

            {summary && isEmpty && (
                <div className={`space-y-10 transition-opacity ${isLoading ? "opacity-60" : "opacity-100"}`}>
                    <EmptyState
                        title={
                            query.range === "all" ? copy.summary.empty.noHistoryTitle : copy.summary.empty.noRangeTitle
                        }
                        description={
                            query.range === "all"
                                ? copy.summary.empty.noHistoryDescription
                                : copy.summary.empty.noRangeDescription
                        }
                        action={
                            query.range !== "all" ? (
                                hydrated ? (
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() => handleFilterChange({ range: "all" })}
                                    >
                                        {copy.summary.empty.resetRange}
                                    </Button>
                                ) : (
                                    <ArrowLink href={resetRangeHref} accent>
                                        {copy.summary.empty.resetRange}
                                    </ArrowLink>
                                )
                            ) : undefined
                        }
                    />

                    <section aria-label={copy.summary.sectionCoverage.title}>
                        <SectionHeader
                            number={copy.summary.sectionValuation.number}
                            title={copy.summary.sectionCoverage.title}
                            meta={copy.summary.coverage.holdingsNote}
                        />
                        <div className="swiss-grid gap-y-6">
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <Kpi
                                    label={copy.summary.hero.investedLabel}
                                    value={<Value value={summary.invested} format="money" />}
                                    approx
                                    approxReason={copy.summary.hero.investedApproxReason}
                                />
                            </div>
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <Kpi
                                    label={copy.summary.coverage.distinctItems}
                                    value={<Value value={summary.distinctItems} format="integer" />}
                                    note={copy.summary.coverage.distinctItemsNote}
                                />
                            </div>
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <Kpi
                                    label={copy.summary.coverage.units}
                                    value={<Value value={summary.units} format="integer" />}
                                    note={copy.summary.coverage.unitsNote}
                                />
                            </div>
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <Kpi
                                    label={copy.summary.coverage.registroCount}
                                    value={<Value value={summary.registroCount} format="integer" />}
                                    note={copy.summary.coverage.registroCountNote}
                                />
                            </div>
                        </div>
                    </section>
                </div>
            )}

            {summary && !isEmpty && hero && (
                <div className={`space-y-12 transition-opacity ${isLoading ? "opacity-60" : "opacity-100"}`}>
                    <section aria-label={copy.summary.sectionValuation.title}>
                        <SectionHeader
                            number={copy.summary.sectionValuation.number}
                            title={copy.summary.sectionValuation.title}
                            meta={
                                summary.lastRegistro ? (
                                    <span className="inline-flex flex-wrap items-center gap-2">
                                        <span>{copy.summary.hero.lastRegistroPrefix}</span>
                                        <RegistroLink
                                            registroId={summary.lastRegistro.registroId}
                                            date={summary.lastRegistro.date}
                                        />
                                    </span>
                                ) : undefined
                            }
                        />

                        <div className="swiss-grid gap-y-8">
                            <div className="col-span-12 lg:col-span-5">
                                <Kpi
                                    size="hero"
                                    label={heroLabel}
                                    value={<Value value={hero.value} format="money" nullReason={hero.nullReason} />}
                                    delta={
                                        hero.profitLoss ? (
                                            <span className="inline-flex flex-wrap items-center gap-2">
                                                {summary.profitLossIsApproximation && (
                                                    <ApproxIndicator
                                                        reason={copy.summary.hero.profitLossApproxReason}
                                                    />
                                                )}
                                                <Delta
                                                    value={hero.profitLoss.percent}
                                                    kind="points"
                                                    nullReason={copy.summary.nullReasons.zeroBase}
                                                />
                                                <Value
                                                    value={hero.profitLoss.absolute}
                                                    format="signedMoney"
                                                    className="text-ink-soft"
                                                />
                                            </span>
                                        ) : (
                                            <Delta value={null} kind="points" nullReason={hero.nullReason} />
                                        )
                                    }
                                    note={
                                        hero.drawdown ? (
                                            <span className="inline-flex items-center gap-1.5">
                                                <span>{copy.summary.hero.drawdownLabel}:</span>
                                                <Delta value={hero.drawdown.percent} kind="points" />
                                            </span>
                                        ) : (
                                            copy.summary.nullReasons.noDrawdown
                                        )
                                    }
                                />

                                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-rule pt-4 text-[13px]">
                                    {hero.bestMarkets.length > 0 ? (
                                        <>
                                            <span className="text-[12px] font-semibold tracking-[0.02em] text-muted uppercase">
                                                {hero.bestMarkets.length > 1
                                                    ? copy.summary.hero.tiedMarketsPrefix
                                                    : copy.summary.hero.bestMarketPrefix}
                                            </span>
                                            <div className="flex flex-wrap items-center gap-3">
                                                {hero.bestMarkets.map(market => (
                                                    <MarketLabel
                                                        key={market}
                                                        market={market}
                                                        showHistoricalNote={false}
                                                    />
                                                ))}
                                            </div>
                                        </>
                                    ) : (
                                        <span className="text-muted">{copy.summary.hero.noBestMarket}</span>
                                    )}
                                </div>

                                <div className="mt-6 grid grid-cols-1 gap-4">
                                    <Kpi
                                        label={copy.summary.hero.investedLabel}
                                        value={
                                            <Value
                                                value={summary.invested}
                                                format="money"
                                                className="whitespace-nowrap"
                                            />
                                        }
                                        approx
                                        approxReason={copy.summary.hero.investedApproxReason}
                                        note={copy.summary.coverage.distinctItemsNote}
                                    />
                                    <Kpi
                                        label={copy.summary.hero.profitLossLabel}
                                        value={
                                            <Value
                                                value={hero.profitLoss?.absolute ?? null}
                                                format="signedMoney"
                                                nullReason={hero.nullReason}
                                                className="whitespace-nowrap"
                                            />
                                        }
                                        approx={summary.profitLossIsApproximation}
                                        approxReason={copy.summary.hero.profitLossApproxReason}
                                        delta={
                                            hero.profitLoss ? (
                                                <Delta
                                                    value={hero.profitLoss.percent}
                                                    kind="points"
                                                    nullReason={copy.summary.nullReasons.zeroBase}
                                                />
                                            ) : undefined
                                        }
                                    />
                                </div>
                            </div>

                            <div className="col-span-12 lg:col-span-7">
                                <LineChart
                                    title={copy.summary.miniChart.title}
                                    description={copy.summary.miniChart.description}
                                    meta={`${summary.registroCount} ${copy.evolution.series.pointsMeta}`}
                                    status={chartStatus}
                                    errorMessage={evolutionState.error ?? undefined}
                                    emptyMessage={copy.summary.miniChart.emptyMessage}
                                    onRetry={hydrated ? () => loadEvolution(query) : undefined}
                                    series={lineSeries}
                                    referenceLines={referenceLines}
                                    formatY={formatMoney}
                                    yAxisLabel={copy.summary.miniChart.yAxisLabel}
                                    height={260}
                                />
                                <div className="mt-4 flex justify-end">
                                    <ArrowLink href={evolutionHref} accent>
                                        {copy.summary.hero.viewEvolution}
                                    </ArrowLink>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section aria-label={copy.summary.sectionMarkets.title}>
                        <SectionHeader
                            number={copy.summary.sectionMarkets.number}
                            title={copy.summary.sectionMarkets.title}
                            meta={
                                summary.profitLossIsApproximation ? (
                                    <ApproxIndicator showText reason={copy.summary.hero.profitLossApproxReason} />
                                ) : undefined
                            }
                        />
                        <DataTable
                            columns={marketColumns}
                            rows={marketRows}
                            rowKey={row => row.market}
                            caption={copy.summary.marketsTable.caption}
                        />
                    </section>

                    <section aria-label={copy.summary.sectionChanges.title}>
                        <SectionHeader
                            number={copy.summary.sectionChanges.number}
                            title={copy.summary.sectionChanges.title}
                            meta={
                                summary.lastRegistro
                                    ? `${copy.summary.hero.lastRegistroPrefix} ${formatDateTime(summary.lastRegistro.date)}`
                                    : undefined
                            }
                        />
                        <DataTable
                            columns={changeColumns}
                            rows={changeRows}
                            rowKey={row => row.period}
                            caption={copy.summary.changesTable.caption}
                        />
                    </section>

                    <section aria-label={copy.summary.sectionCoverage.title}>
                        <SectionHeader
                            number={copy.summary.sectionCoverage.number}
                            title={copy.summary.sectionCoverage.title}
                            meta={copy.summary.coverage.holdingsNote}
                        />
                        <div className="swiss-grid gap-y-6">
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <Kpi
                                    label={copy.summary.coverage.distinctItems}
                                    value={<Value value={summary.distinctItems} format="integer" />}
                                    note={copy.summary.coverage.distinctItemsNote}
                                />
                            </div>
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <Kpi
                                    label={copy.summary.coverage.units}
                                    value={<Value value={summary.units} format="integer" />}
                                    note={copy.summary.coverage.unitsNote}
                                />
                            </div>
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <Kpi
                                    label={copy.summary.coverage.registroCount}
                                    value={<Value value={summary.registroCount} format="integer" />}
                                    note={copy.summary.coverage.registroCountNote}
                                />
                            </div>
                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                <div className="border-t border-rule-strong py-5">
                                    <div className="space-y-4">
                                        <div>
                                            <div className="text-[12px] font-semibold tracking-[0.02em] text-muted uppercase">
                                                {copy.summary.coverage.firstRegistro}
                                            </div>
                                            <div className="mt-1">
                                                {summary.firstRegistro ? (
                                                    <ArrowLink href={`/registros/${summary.firstRegistro.registroId}`}>
                                                        #{summary.firstRegistro.registroId} ·{" "}
                                                        {formatDateTime(summary.firstRegistro.date)}
                                                    </ArrowLink>
                                                ) : (
                                                    <Value
                                                        value={null}
                                                        format="datetime"
                                                        nullReason={copy.summary.nullReasons.noRegistros}
                                                    />
                                                )}
                                            </div>
                                        </div>
                                        <div className="border-t border-rule pt-3">
                                            <div className="text-[12px] font-semibold tracking-[0.02em] text-muted uppercase">
                                                {copy.summary.coverage.lastRegistro}
                                            </div>
                                            <div className="mt-1">
                                                {summary.lastRegistro ? (
                                                    <ArrowLink
                                                        href={`/registros/${summary.lastRegistro.registroId}`}
                                                        accent
                                                    >
                                                        #{summary.lastRegistro.registroId} ·{" "}
                                                        {formatDateTime(summary.lastRegistro.date)}
                                                    </ArrowLink>
                                                ) : (
                                                    <Value
                                                        value={null}
                                                        format="datetime"
                                                        nullReason={copy.summary.nullReasons.noRegistros}
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
