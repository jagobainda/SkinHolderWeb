import { useEffect, useMemo, useRef, useState } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import { LineChart } from "../../charts/index.ts";
import {
    ArrowLink,
    Button,
    Delta,
    EmptyState,
    FilterBar,
    Kpi,
    MarketLabel,
    SectionHeader,
    Value,
    type FilterValues,
} from "../../ui/index.ts";
import type { EvolutionDto, MarketFilter, StatsSummaryDto } from "../../../lib/api/types.ts";
import { ClientApiError, fetchApi } from "../../../lib/client/api.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { copy } from "../../../lib/copy.ts";
import { buildPageHref, rangeToDates, type Range } from "../../../lib/filters.ts";
import { formatMoney } from "../../../lib/format.ts";
import { getOrderedMarkets } from "../../../lib/markets.ts";
import { buildEvolutionLineSeries, buildEvolutionReferenceLines, resolveHeroMetric } from "./summary-data.ts";
import { RequestState } from "../shared/SharedBlocks.tsx";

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
    const resetRangeHref = buildPageHref("/", query, { range: "all" });

    const markets = useMemo(() => (summary ? getOrderedMarkets(summary.markets) : []), [summary]);
    const hero = useMemo(() => (summary ? resolveHeroMetric(summary, query.market) : null), [summary, query.market]);
    const lineSeries = useMemo(
        () => (evolutionState.data ? buildEvolutionLineSeries(evolutionState.data, markets) : []),
        [evolutionState.data, markets],
    );
    const referenceLines = useMemo(
        () => (evolutionState.data ? buildEvolutionReferenceLines(evolutionState.data) : []),
        [evolutionState.data],
    );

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
              : lineSeries.some(s => s.id !== "invested" && s.points.some(p => p.y !== null))
                ? "ready"
                : "empty";

    const isEmpty = summary !== null && summary.registroCount === 0;
    const text = copy.summary;

    return (
        <div className="flex min-w-0 flex-col xl:min-h-0 xl:flex-1">
            <FilterBar
                className="mb-4! shrink-0"
                values={query}
                showMarket
                showRange
                onChange={hydrated ? handleFilterChange : undefined}
                buildHref={patch => buildPageHref("/", query, patch)}
            />

            <RequestState
                loading={isLoading}
                loadingLabel={text.updating}
                error={activeError}
                errorTitle={text.error.title}
                onRetry={hydrated ? handleRetryAll : undefined}
            />

            {summary && hero && (
                <section
                    className={`neu-card flex min-w-0 flex-col gap-5 transition-opacity xl:min-h-0 xl:flex-1 ${isLoading ? "opacity-60" : "opacity-100"}`}
                    aria-label={text.sectionValuation.title}
                >
                    <SectionHeader
                        className="mb-0!"
                        number={text.sectionValuation.number}
                        title={text.sectionValuation.title}
                    />

                    {isEmpty ? (
                        <>
                            <EmptyState
                                title={query.range === "all" ? text.empty.noHistoryTitle : text.empty.noRangeTitle}
                                description={
                                    query.range === "all"
                                        ? text.empty.noHistoryDescription
                                        : text.empty.noRangeDescription
                                }
                                action={
                                    query.range !== "all" ? (
                                        hydrated ? (
                                            <Button
                                                variant="primary"
                                                size="sm"
                                                onClick={() => handleFilterChange({ range: "all" })}
                                            >
                                                {text.empty.resetRange}
                                            </Button>
                                        ) : (
                                            <ArrowLink href={resetRangeHref} accent>
                                                {text.empty.resetRange}
                                            </ArrowLink>
                                        )
                                    ) : undefined
                                }
                            />
                            <div className="grid gap-4 md:grid-cols-3">
                                <Kpi
                                    label={text.hero.investedLabel}
                                    value={
                                        <Value
                                            value={summary.invested}
                                            format="money"
                                            nullReason={copy.items.nullReasons.noPurchaseCost}
                                        />
                                    }
                                    approx={summary.invested !== null}
                                    approxReason={text.hero.investedApproxReason}
                                />
                                <Kpi
                                    label={text.coverage.distinctItems}
                                    value={<Value value={summary.distinctItems} format="integer" />}
                                    note={text.coverage.distinctItemsNote}
                                />
                                <Kpi
                                    label={text.coverage.units}
                                    value={<Value value={summary.units} format="integer" />}
                                    note={text.coverage.unitsNote}
                                />
                            </div>
                        </>
                    ) : (
                        <>
                            <Kpi
                                size="display"
                                label={heroLabel}
                                value={<Value value={hero.value} format="money" nullReason={hero.nullReason} />}
                                note={
                                    hero.bestMarkets.length > 0 ? (
                                        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                                            <span className="eyebrow">
                                                {hero.bestMarkets.length > 1
                                                    ? text.hero.tiedMarketsPrefix
                                                    : text.hero.bestMarketPrefix}
                                            </span>
                                            {hero.bestMarkets.map(market => (
                                                <MarketLabel key={market} market={market} />
                                            ))}
                                        </span>
                                    ) : (
                                        text.hero.noBestMarket
                                    )
                                }
                            />

                            <div className="flex min-w-0 flex-col gap-5 xl:min-h-0 xl:flex-1 xl:flex-row">
                                <div className="grid gap-4 md:grid-cols-3 xl:w-1/3 xl:shrink-0 xl:grid-cols-1 xl:content-start">
                                    <Kpi
                                        label={text.hero.investedLabel}
                                        value={
                                            <Value
                                                value={summary.invested}
                                                format="money"
                                                nullReason={copy.items.nullReasons.noPurchaseCost}
                                            />
                                        }
                                        approx={summary.invested !== null}
                                        approxReason={text.hero.investedApproxReason}
                                    />
                                    <Kpi
                                        label={text.hero.profitLossLabel}
                                        value={
                                            <Value
                                                value={hero.profitLoss?.absolute}
                                                format="signedMoney"
                                                nullReason={hero.nullReason}
                                            />
                                        }
                                        approx={summary.profitLossIsApproximation && hero.profitLoss !== null}
                                        approxReason={text.hero.profitLossApproxReason}
                                        delta={
                                            hero.profitLoss && (
                                                <Delta
                                                    value={hero.profitLoss.percent}
                                                    kind="points"
                                                    nullReason={text.nullReasons.zeroBase}
                                                />
                                            )
                                        }
                                    />
                                    <Kpi
                                        label={text.hero.drawdownLabel}
                                        value={
                                            <Value
                                                value={hero.drawdown?.absolute}
                                                format="signedMoney"
                                                nullReason={text.nullReasons.noDrawdown}
                                            />
                                        }
                                        delta={
                                            hero.drawdown && (
                                                <Delta
                                                    value={hero.drawdown.percent}
                                                    kind="points"
                                                    nullReason={text.nullReasons.zeroBase}
                                                />
                                            )
                                        }
                                    />
                                </div>
                                <LineChart
                                    title={text.miniChart.title}
                                    description={text.miniChart.description}
                                    status={chartStatus}
                                    errorMessage={evolutionState.error ?? undefined}
                                    emptyMessage={text.miniChart.emptyMessage}
                                    onRetry={hydrated ? () => loadEvolution(query) : undefined}
                                    series={lineSeries}
                                    referenceLines={referenceLines}
                                    formatY={formatMoney}
                                    yAxisLabel={text.miniChart.yAxisLabel}
                                    height={192}
                                    fit
                                />
                            </div>
                        </>
                    )}
                </section>
            )}
        </div>
    );
}
