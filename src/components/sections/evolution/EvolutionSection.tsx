import { useEffect, useMemo, useState } from "react";
import { DrawdownChart, LineChart, PeriodHeatmap } from "../../charts/index.ts";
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
    SegmentedControl,
    Value,
    type DataTableColumn,
    type FilterValues,
    type SegmentedOption,
} from "../../ui/index.ts";
import type { EvolutionDto, Market, MarketFilter, PerformancePeriod } from "../../../lib/api/types.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { copy } from "../../../lib/copy/index.ts";
import { buildPageHref, type Granularity, type Range } from "../../../lib/filters.ts";
import {
    formatDate,
    formatDateTime,
    formatInteger,
    formatMoney,
    formatPoints,
    formatSignedMoney,
    formatSignedPoints,
} from "../../../lib/format.ts";
import {
    buildDrawdownChartData,
    buildDrawdownSummaryRows,
    buildEvolutionLineSeries,
    buildEvolutionPointRows,
    buildEvolutionReferenceLines,
    buildPerformanceSummaryRows,
    buildPeriodDetailRows,
    buildPeriodHeatmapModel,
    formatPeriodLabel,
    getEvolutionMarkets,
    resolveDetailMarket,
    type DrawdownSummaryRow,
    type EvolutionPointRow,
    type PerformanceSummaryRow,
    type PeriodDetailRow,
} from "./evolution-data.ts";

export type EvolutionFilterQuery = {
    market: MarketFilter;
    range: Range;
    granularity: Granularity;
};

export interface EvolutionSectionProps {
    initialEvolution: EvolutionDto | null;
    initialQuery: EvolutionFilterQuery;
    initialError?: string | null;
}

const INITIAL_VISIBLE_ROWS = 12;

const CADENCE_OPTIONS: readonly SegmentedOption<PerformancePeriod>[] = [
    { value: "month", label: copy.evolution.performance.cadences.month },
    { value: "week", label: copy.evolution.performance.cadences.week },
    { value: "day", label: copy.evolution.performance.cadences.day },
];

function initialCadenceForGranularity(granularity: Granularity): PerformancePeriod {
    if (granularity === "day" || granularity === "week" || granularity === "month") return granularity;
    return "month";
}

function RegistroDateLink({ registroId, date }: { registroId: number; date: string }) {
    return (
        <a
            href={`/registros/${registroId}`}
            className="tnum inline-flex flex-col items-end gap-0.5 text-ink underline decoration-rule underline-offset-2 transition-colors hover:text-accent hover:decoration-accent md:items-end"
        >
            <span className="font-semibold">{formatDate(date)}</span>
            <span className="text-[12px] text-muted">#{registroId}</span>
        </a>
    );
}

function SignedStreak({ value }: { value: number }) {
    const rounded = Math.round(value);
    const direction = rounded > 0 ? "up" : rounded < 0 ? "down" : "neutral";
    const toneClass = direction === "up" ? "text-positive" : direction === "down" ? "text-negative" : "text-muted";
    const label =
        direction === "up"
            ? copy.evolution.performance.streakPositiveLabel
            : direction === "down"
              ? copy.evolution.performance.streakNegativeLabel
              : copy.evolution.performance.streakNeutralLabel;
    const text = rounded > 0 ? `+${rounded}` : formatInteger(rounded);

    return (
        <span className={`tnum inline-flex items-center gap-1 font-semibold ${toneClass}`} data-numeric="true">
            {direction === "up" && (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
                    <path d="M5 1.5L9 8H1L5 1.5Z" fill="currentColor" />
                </svg>
            )}
            {direction === "down" && (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
                    <path d="M5 8.5L1 2H9L5 8.5Z" fill="currentColor" />
                </svg>
            )}
            {direction === "neutral" && (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
                    <line x1="1" y1="5" x2="9" y2="5" stroke="currentColor" strokeWidth="1.8" />
                </svg>
            )}
            <span className="sr-only">{label}: </span>
            <span>{text}</span>
        </span>
    );
}

export function EvolutionSection({ initialEvolution, initialQuery, initialError = null }: EvolutionSectionProps) {
    const [hydrated, setHydrated] = useState(false);
    const {
        data: evolution,
        query,
        setQuery,
        status,
        error,
        retry,
    } = useFilteredData<EvolutionDto | null, EvolutionFilterQuery>(
        "/api/stats/evolution",
        initialQuery,
        initialEvolution,
    );

    const [preferredMarket, setPreferredMarket] = useState<Market | null>(null);
    const [cadence, setCadence] = useState<PerformancePeriod>(() =>
        initialCadenceForGranularity(initialQuery.granularity),
    );
    const [showAllPoints, setShowAllPoints] = useState(false);
    const [showAllPeriodRows, setShowAllPeriodRows] = useState(false);

    useEffect(() => {
        setHydrated(true);
    }, []);

    function handleFilterChange(patch: Partial<FilterValues>) {
        const nextQuery: EvolutionFilterQuery = {
            market: (patch.market ?? query.market) as MarketFilter,
            range: (patch.range ?? query.range) as Range,
            granularity: (patch.granularity ?? query.granularity) as Granularity,
        };
        if (patch.granularity) {
            setCadence(initialCadenceForGranularity(nextQuery.granularity));
        }
        setShowAllPoints(false);
        setShowAllPeriodRows(false);
        setQuery(nextQuery);
    }

    const activeError = error?.message ?? (evolution === null ? initialError : null);
    const isLoading = status === "loading";
    const resetRangeHref = buildPageHref("/evolucion", query, { range: "all" });

    const markets = useMemo(() => (evolution ? getEvolutionMarkets(evolution) : []), [evolution]);
    const detailMarket = useMemo(
        () => (evolution ? resolveDetailMarket(markets, evolution.performance, preferredMarket) : null),
        [evolution, markets, preferredMarket],
    );

    const detailMarketOptions = useMemo<SegmentedOption<Market>[]>(
        () => markets.map(market => ({ value: market, label: copy.common.markets[market] })),
        [markets],
    );

    const lineSeries = useMemo(
        () => (evolution ? buildEvolutionLineSeries(evolution, markets) : []),
        [evolution, markets],
    );
    const referenceLines = useMemo(() => (evolution ? buildEvolutionReferenceLines(evolution) : []), [evolution]);

    const activePerformance = detailMarket && evolution ? evolution.performance[detailMarket] : undefined;
    const drawdownData = useMemo(() => buildDrawdownChartData(activePerformance), [activePerformance]);
    const drawdownRows = useMemo(
        () => (evolution ? buildDrawdownSummaryRows(evolution, markets) : []),
        [evolution, markets],
    );

    const activePeriodPerformance = activePerformance?.byPeriod[cadence];
    const heatmapModel = useMemo(
        () => buildPeriodHeatmapModel(activePeriodPerformance?.periods ?? [], cadence),
        [activePeriodPerformance, cadence],
    );
    const performanceRows = useMemo(
        () => (evolution ? buildPerformanceSummaryRows(evolution, markets, cadence) : []),
        [evolution, markets, cadence],
    );
    const allPeriodDetailRows = useMemo(
        () => buildPeriodDetailRows(activePeriodPerformance?.periods ?? [], cadence),
        [activePeriodPerformance, cadence],
    );
    const visiblePeriodDetailRows = showAllPeriodRows
        ? allPeriodDetailRows
        : allPeriodDetailRows.slice(0, INITIAL_VISIBLE_ROWS);

    const allPointRows = useMemo(() => (evolution ? buildEvolutionPointRows(evolution) : []), [evolution]);
    const visiblePointRows = showAllPoints ? allPointRows : allPointRows.slice(0, INITIAL_VISIBLE_ROWS);

    const drawdownColumns = useMemo<DataTableColumn<DrawdownSummaryRow>[]>(
        () => [
            {
                key: "market",
                header: copy.evolution.drawdown.columns.market,
                render: row => <MarketLabel market={row.market} />,
            },
            {
                key: "current",
                header: copy.evolution.drawdown.columns.current,
                numeric: true,
                sortable: true,
                sortValue: row => row.current?.change.percent ?? null,
                render: row =>
                    row.current ? (
                        <div className="inline-flex flex-col items-end gap-0.5">
                            <Delta
                                value={row.current.change.percent}
                                kind="points"
                                nullReason={copy.evolution.performance.nullReasons.zeroBase}
                            />
                            <Value
                                value={row.current.change.absolute}
                                format="signedMoney"
                                className="text-[12px] text-muted"
                            />
                        </div>
                    ) : (
                        <Delta value={null} kind="points" nullReason={copy.evolution.drawdown.noCurrentDrawdown} />
                    ),
            },
            {
                key: "worstDrop",
                header: copy.evolution.drawdown.columns.worstDrop,
                numeric: true,
                emphasis: true,
                sortable: true,
                sortValue: row => row.maximumDrawdown?.change.percent ?? null,
                render: row =>
                    row.maximumDrawdown ? (
                        <div className="inline-flex flex-col items-end gap-0.5">
                            <Delta
                                value={row.maximumDrawdown.change.percent}
                                kind="points"
                                nullReason={copy.evolution.performance.nullReasons.zeroBase}
                            />
                            <Value
                                value={row.maximumDrawdown.change.absolute}
                                format="signedMoney"
                                className="text-[12px] text-muted"
                            />
                        </div>
                    ) : (
                        <Delta value={null} kind="points" nullReason={copy.evolution.drawdown.noEpisode} />
                    ),
            },
            {
                key: "peak",
                header: copy.evolution.drawdown.columns.peak,
                align: "right",
                render: row =>
                    row.maximumDrawdown ? (
                        <RegistroDateLink
                            registroId={row.maximumDrawdown.peak.registroId}
                            date={row.maximumDrawdown.peak.date}
                        />
                    ) : (
                        <Value value={null} format="date" nullReason={copy.evolution.drawdown.noEpisode} />
                    ),
            },
            {
                key: "valley",
                header: copy.evolution.drawdown.columns.valley,
                align: "right",
                render: row =>
                    row.maximumDrawdown ? (
                        <RegistroDateLink
                            registroId={row.maximumDrawdown.valley.registroId}
                            date={row.maximumDrawdown.valley.date}
                        />
                    ) : (
                        <Value value={null} format="date" nullReason={copy.evolution.drawdown.noEpisode} />
                    ),
            },
            {
                key: "recovery",
                header: copy.evolution.drawdown.columns.recovery,
                align: "right",
                render: row => {
                    if (!row.maximumDrawdown) {
                        return <Value value={null} format="date" nullReason={copy.evolution.drawdown.noEpisode} />;
                    }
                    if (!row.maximumDrawdown.recovery) {
                        return <Badge variant="danger">{copy.evolution.drawdown.unrecovered}</Badge>;
                    }
                    return (
                        <RegistroDateLink
                            registroId={row.maximumDrawdown.recovery.registroId}
                            date={row.maximumDrawdown.recovery.date}
                        />
                    );
                },
            },
        ],
        [],
    );

    const performanceColumns = useMemo<DataTableColumn<PerformanceSummaryRow>[]>(
        () => [
            {
                key: "market",
                header: copy.evolution.performance.columns.market,
                render: row => <MarketLabel market={row.market} />,
            },
            {
                key: "best",
                header: copy.evolution.performance.columns.best,
                numeric: true,
                render: row =>
                    row.best && row.best.change ? (
                        <div className="inline-flex flex-col items-end gap-0.5">
                            <Delta
                                value={row.best.change.percent}
                                kind="points"
                                nullReason={copy.evolution.performance.nullReasons.zeroBase}
                            />
                            <Value
                                value={row.best.change.absolute}
                                format="signedMoney"
                                className="text-[12px] text-muted"
                            />
                            <a
                                href={`/registros/${row.best.close.registroId}`}
                                className="tnum text-[12px] text-muted underline decoration-rule underline-offset-2 transition-colors hover:text-accent hover:decoration-accent"
                            >
                                {formatPeriodLabel(row.best.periodStart, cadence)} · #{row.best.close.registroId}
                            </a>
                        </div>
                    ) : (
                        <Delta
                            value={null}
                            kind="points"
                            nullReason={copy.evolution.performance.nullReasons.noBestOrWorst}
                        />
                    ),
            },
            {
                key: "worst",
                header: copy.evolution.performance.columns.worst,
                numeric: true,
                render: row =>
                    row.worst && row.worst.change ? (
                        <div className="inline-flex flex-col items-end gap-0.5">
                            <Delta
                                value={row.worst.change.percent}
                                kind="points"
                                nullReason={copy.evolution.performance.nullReasons.zeroBase}
                            />
                            <Value
                                value={row.worst.change.absolute}
                                format="signedMoney"
                                className="text-[12px] text-muted"
                            />
                            <a
                                href={`/registros/${row.worst.close.registroId}`}
                                className="tnum text-[12px] text-muted underline decoration-rule underline-offset-2 transition-colors hover:text-accent hover:decoration-accent"
                            >
                                {formatPeriodLabel(row.worst.periodStart, cadence)} · #{row.worst.close.registroId}
                            </a>
                        </div>
                    ) : (
                        <Delta
                            value={null}
                            kind="points"
                            nullReason={copy.evolution.performance.nullReasons.noBestOrWorst}
                        />
                    ),
            },
            {
                key: "volatility",
                header: copy.evolution.performance.columns.volatility,
                numeric: true,
                sortable: true,
                sortValue: row => row.volatility,
                render: row => (
                    <Value
                        value={row.volatility}
                        format="points"
                        nullReason={copy.evolution.performance.nullReasons.volatilityNeedsTwo}
                    />
                ),
            },
            {
                key: "positivePercent",
                header: copy.evolution.performance.columns.positivePercent,
                numeric: true,
                sortable: true,
                sortValue: row => row.positivePercent,
                render: row => (
                    <Value
                        value={row.positivePercent}
                        format="points"
                        nullReason={copy.evolution.performance.nullReasons.noCalculableReturns}
                    />
                ),
            },
            {
                key: "longestPositive",
                header: copy.evolution.performance.columns.longestPositive,
                numeric: true,
                render: row => <Value value={row.streaks.longestPositive} format="integer" />,
            },
            {
                key: "longestNegative",
                header: copy.evolution.performance.columns.longestNegative,
                numeric: true,
                render: row => <Value value={row.streaks.longestNegative} format="integer" />,
            },
            {
                key: "currentStreak",
                header: copy.evolution.performance.columns.currentStreak,
                numeric: true,
                render: row => <SignedStreak value={row.streaks.current} />,
            },
            {
                key: "observed",
                header: copy.evolution.performance.columns.observed,
                numeric: true,
                render: row => (
                    <span className="tnum text-[13px] text-muted">
                        {formatInteger(row.totalPeriods)} / {formatInteger(row.validReturnsCount)}
                    </span>
                ),
            },
        ],
        [cadence],
    );

    const periodDetailColumns = useMemo<DataTableColumn<PeriodDetailRow>[]>(
        () => [
            {
                key: "period",
                header: copy.evolution.performance.detailColumns.period,
                sortable: true,
                sortValue: row => row.periodStart,
                render: row => <span className="font-semibold text-ink">{row.periodLabel}</span>,
            },
            {
                key: "close",
                header: copy.evolution.performance.detailColumns.close,
                sortable: true,
                sortValue: row => row.closeDate,
                render: row => (
                    <a
                        href={`/registros/${row.closeRegistroId}`}
                        className="tnum inline-flex min-h-8 items-center gap-1.5 text-[13px] font-semibold text-ink underline decoration-rule-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                    >
                        <span>#{row.closeRegistroId}</span>
                        <span className="font-medium text-muted">· {formatDateTime(row.closeDate)}</span>
                    </a>
                ),
            },
            {
                key: "returnPercent",
                header: copy.evolution.performance.detailColumns.returnPercent,
                numeric: true,
                sortable: true,
                sortValue: row => row.change?.percent ?? null,
                render: row => (
                    <Delta
                        value={row.change?.percent ?? null}
                        kind="points"
                        nullReason={
                            row.change
                                ? copy.evolution.performance.nullReasons.zeroBase
                                : copy.evolution.performance.nullReasons.noConsecutiveBase
                        }
                    />
                ),
            },
            {
                key: "returnAbsolute",
                header: copy.evolution.performance.detailColumns.returnAbsolute,
                numeric: true,
                sortable: true,
                sortValue: row => row.change?.absolute ?? null,
                render: row => (
                    <Value
                        value={row.change?.absolute ?? null}
                        format="signedMoney"
                        nullReason={copy.evolution.performance.nullReasons.noConsecutiveBase}
                    />
                ),
            },
        ],
        [],
    );

    const pointColumns = useMemo<DataTableColumn<EvolutionPointRow>[]>(() => {
        const base: DataTableColumn<EvolutionPointRow>[] = [
            {
                key: "registro",
                header: copy.evolution.pointsTable.columns.registro,
                sortable: true,
                sortValue: row => row.registroId,
                render: row => (
                    <a
                        href={`/registros/${row.registroId}`}
                        className="tnum inline-flex min-h-8 items-center font-semibold text-ink underline decoration-rule-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                    >
                        #{row.registroId}
                    </a>
                ),
            },
            {
                key: "date",
                header: copy.evolution.pointsTable.columns.date,
                sortable: true,
                sortValue: row => row.date,
                render: row => <Value value={row.date} format="datetime" />,
            },
            {
                key: "periodStart",
                header: copy.evolution.pointsTable.columns.periodStart,
                sortable: true,
                sortValue: row => row.periodStart,
                render: row =>
                    row.periodStart ? (
                        <Value value={row.periodStart} format="date" />
                    ) : (
                        <span className="text-[12px] text-muted">{copy.evolution.pointsTable.notGrouped}</span>
                    ),
            },
        ];

        for (const market of markets) {
            base.push({
                key: market,
                header: copy.common.markets[market],
                numeric: true,
                sortable: true,
                sortValue: row => row.values[market] ?? null,
                render: row => (
                    <Value
                        value={row.values[market] ?? null}
                        format="money"
                        nullReason={
                            market === "gamerpay"
                                ? copy.evolution.pointsTable.gamerpayClosed
                                : copy.evolution.pointsTable.missingValue
                        }
                    />
                ),
            });
        }

        return base;
    }, [markets]);

    const isEmpty = evolution !== null && evolution.points.length === 0;
    const detailMarketLabel = detailMarket ? copy.common.markets[detailMarket] : "";

    return (
        <div>
            <FilterBar
                values={query}
                showMarket
                showRange
                showGranularity
                onChange={hydrated ? handleFilterChange : undefined}
                buildHref={patch => buildPageHref("/evolucion", query, patch)}
            />

            {isLoading && (
                <p role="status" aria-live="polite" className="mb-4 text-[12px] font-semibold text-muted">
                    {copy.evolution.updating}
                </p>
            )}

            {activeError && (
                <div className="mb-8">
                    <ErrorState
                        title={copy.evolution.error.title}
                        description={activeError}
                        onRetry={hydrated ? retry : undefined}
                    />
                </div>
            )}

            {evolution && isEmpty && (
                <div className={`space-y-8 transition-opacity ${isLoading ? "opacity-60" : "opacity-100"}`}>
                    <EmptyState
                        title={
                            query.range === "all"
                                ? copy.evolution.empty.noHistoryTitle
                                : copy.evolution.empty.noRangeTitle
                        }
                        description={
                            query.range === "all"
                                ? copy.evolution.empty.noHistoryDescription
                                : copy.evolution.empty.noRangeDescription
                        }
                        action={
                            query.range !== "all" ? (
                                hydrated ? (
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() => handleFilterChange({ range: "all" })}
                                    >
                                        {copy.evolution.empty.resetRange}
                                    </Button>
                                ) : (
                                    <ArrowLink href={resetRangeHref} accent>
                                        {copy.evolution.empty.resetRange}
                                    </ArrowLink>
                                )
                            ) : undefined
                        }
                    />

                    {evolution.investedLine > 0 && (
                        <div className="swiss-grid">
                            <div className="col-span-12 sm:col-span-6 lg:col-span-4">
                                <Kpi
                                    label={copy.evolution.series.investedLineLabel}
                                    value={<Value value={evolution.investedLine} format="money" />}
                                    approx={evolution.isApproximation}
                                    approxReason={copy.evolution.series.investedApproxReason}
                                />
                            </div>
                        </div>
                    )}
                </div>
            )}

            {evolution && !isEmpty && (
                <div className={`space-y-12 transition-opacity ${isLoading ? "opacity-60" : "opacity-100"}`}>
                    <section aria-label={copy.evolution.sectionSeries.title}>
                        <SectionHeader
                            number={copy.evolution.sectionSeries.number}
                            title={copy.evolution.sectionSeries.title}
                            meta={
                                <span className="inline-flex flex-wrap items-center gap-3">
                                    <span>
                                        {copy.evolution.series.granularityPrefix}{" "}
                                        {copy.common.filters.granularities[query.granularity]}
                                    </span>
                                    <span>
                                        {formatInteger(evolution.points.length)} {copy.evolution.series.pointsMeta}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        {evolution.isApproximation && (
                                            <ApproxIndicator reason={copy.evolution.series.investedApproxReason} />
                                        )}
                                        <span>
                                            {copy.evolution.series.investedLineLabel}:{" "}
                                            {formatMoney(evolution.investedLine)}
                                        </span>
                                    </span>
                                </span>
                            }
                        />

                        <LineChart
                            title={copy.evolution.series.chartTitle}
                            description={copy.evolution.series.chartDescription}
                            meta={`${formatInteger(evolution.points.length)} ${copy.evolution.series.pointsMeta}`}
                            status={lineSeries.some(s => s.points.some(p => p.y !== null)) ? "ready" : "empty"}
                            emptyMessage={copy.evolution.series.emptyMessage}
                            series={lineSeries}
                            referenceLines={referenceLines}
                            formatY={formatMoney}
                            yAxisLabel={copy.evolution.series.yAxisLabel}
                            height={340}
                        />
                    </section>

                    <section aria-label={copy.evolution.sectionDrawdown.title}>
                        <SectionHeader
                            number={copy.evolution.sectionDrawdown.number}
                            title={copy.evolution.sectionDrawdown.title}
                            meta={
                                detailMarket ? (
                                    <MarketLabel
                                        market={detailMarket}
                                        showHistoricalNote={detailMarket === "gamerpay"}
                                    />
                                ) : undefined
                            }
                        />

                        {markets.length > 1 && detailMarket && (
                            <div className="mb-5">
                                <SegmentedControl
                                    label={copy.evolution.drawdown.detailMarketLabel}
                                    options={detailMarketOptions}
                                    value={detailMarket}
                                    onChange={next => setPreferredMarket(next)}
                                />
                            </div>
                        )}

                        <DrawdownChart
                            title={`${copy.evolution.drawdown.chartTitle} — ${detailMarketLabel}`}
                            description={copy.evolution.drawdown.chartDescription}
                            status={drawdownData.points.length > 0 ? "ready" : "empty"}
                            emptyMessage={copy.evolution.drawdown.emptyMessage}
                            points={drawdownData.points}
                            worstEpisode={drawdownData.worstEpisode}
                            formatPercent={formatPoints}
                            formatMoney={formatSignedMoney}
                            height={250}
                        />

                        <div className="mt-8">
                            <DataTable
                                columns={drawdownColumns}
                                rows={drawdownRows}
                                rowKey={row => row.market}
                                caption={copy.evolution.drawdown.tableCaption}
                                showCaption
                            />
                        </div>
                    </section>

                    <section aria-label={copy.evolution.sectionPerformance.title}>
                        <SectionHeader
                            number={copy.evolution.sectionPerformance.number}
                            title={copy.evolution.sectionPerformance.title}
                            meta={
                                <span>
                                    {copy.evolution.performance.cadences[cadence]} · {detailMarketLabel}
                                </span>
                            }
                        />

                        <div className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-4">
                            <SegmentedControl
                                label={copy.evolution.performance.cadenceLabel}
                                options={CADENCE_OPTIONS}
                                value={cadence}
                                onChange={next => {
                                    setCadence(next);
                                    setShowAllPeriodRows(false);
                                }}
                            />
                            {markets.length > 1 && detailMarket && (
                                <SegmentedControl
                                    label={copy.evolution.drawdown.detailMarketLabel}
                                    options={detailMarketOptions}
                                    value={detailMarket}
                                    onChange={next => setPreferredMarket(next)}
                                />
                            )}
                        </div>

                        <PeriodHeatmap
                            title={`${copy.evolution.performance.heatmapTitle} (${copy.evolution.performance.cadences[cadence].toLowerCase()}) — ${detailMarketLabel}`}
                            description={
                                heatmapModel.truncated
                                    ? `${copy.evolution.performance.heatmapDescription} ${copy.evolution.performance.heatmapTruncatedNote}`
                                    : copy.evolution.performance.heatmapDescription
                            }
                            meta={`${formatInteger(activePeriodPerformance?.periods.length ?? 0)} ${copy.evolution.performance.cadenceUnits[cadence]}`}
                            status={heatmapModel.cells.length > 0 ? "ready" : "empty"}
                            emptyMessage={copy.evolution.performance.heatmapEmpty}
                            cells={heatmapModel.cells}
                            columns={heatmapModel.columns}
                            rows={heatmapModel.rows}
                            formatValue={formatSignedPoints}
                            formatSecondary={formatSignedMoney}
                        />

                        <div className="mt-8">
                            <DataTable
                                columns={performanceColumns}
                                rows={performanceRows}
                                rowKey={row => row.market}
                                caption={copy.evolution.performance.summaryCaption}
                                showCaption
                            />
                        </div>

                        {allPeriodDetailRows.length > 0 && (
                            <div className="mt-8 border-t border-rule pt-6">
                                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                    <h3 className="m-0 text-[12px] font-bold tracking-[0.03em] text-ink uppercase">
                                        {copy.evolution.performance.detailTitle} — {detailMarketLabel} (
                                        {formatInteger(allPeriodDetailRows.length)})
                                    </h3>
                                    {allPeriodDetailRows.length > INITIAL_VISIBLE_ROWS && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setShowAllPeriodRows(prev => !prev)}
                                        >
                                            {showAllPeriodRows
                                                ? copy.evolution.performance.detailShowLess
                                                : `${copy.evolution.performance.detailShowAll} (${formatInteger(allPeriodDetailRows.length)})`}
                                        </Button>
                                    )}
                                </div>
                                <DataTable
                                    columns={periodDetailColumns}
                                    rows={visiblePeriodDetailRows}
                                    rowKey={row => row.id}
                                    caption={copy.evolution.performance.detailCaption}
                                />
                            </div>
                        )}
                    </section>

                    <section aria-label={copy.evolution.sectionPoints.title}>
                        <SectionHeader
                            number={copy.evolution.sectionPoints.number}
                            title={copy.evolution.sectionPoints.title}
                            meta={
                                <span className="inline-flex items-center gap-3">
                                    <span>
                                        {formatInteger(allPointRows.length)} {copy.evolution.series.pointsMeta}
                                    </span>
                                    <span className="text-muted">
                                        {copy.common.filters.granularities[query.granularity]}
                                    </span>
                                </span>
                            }
                        />

                        <DataTable
                            columns={pointColumns}
                            rows={visiblePointRows}
                            rowKey={row => String(row.registroId)}
                            caption={copy.evolution.pointsTable.caption}
                        />

                        {allPointRows.length > INITIAL_VISIBLE_ROWS && (
                            <div className="mt-4 flex justify-end">
                                <Button variant="secondary" size="sm" onClick={() => setShowAllPoints(prev => !prev)}>
                                    {showAllPoints
                                        ? copy.evolution.pointsTable.showLess
                                        : `${copy.evolution.pointsTable.showAll} (${formatInteger(allPointRows.length)})`}
                                </Button>
                            </div>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
}
