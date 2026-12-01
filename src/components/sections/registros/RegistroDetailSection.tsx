import { useEffect, useMemo, useRef, useState } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import type {
    AttributionDto,
    AttributionItemDto,
    Market,
    MarketFilter,
    RegistroDetailDto,
    RegistroStatsDto,
    RegistroStatsItemDto,
} from "../../../lib/api/types.ts";
import { ClientApiError, fetchApi } from "../../../lib/client/api.ts";
import { copy } from "../../../lib/copy.ts";
import { buildPageHref } from "../../../lib/filters.ts";
import { formatDateTime, formatInteger, formatMoney, formatSignedMoney } from "../../../lib/format.ts";
import { getVisibleMarkets } from "../../../lib/markets.ts";
import { WaterfallChart } from "../../charts/index.ts";
import {
    ApproxIndicator,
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
    Select,
    TextField,
    Value,
    type BadgeVariant,
    type DataTableColumn,
    type FilterValues,
} from "../../ui/index.ts";
import {
    buildAttributionWaterfallSteps,
    buildCompareOptions,
    getTotalNullReason,
    rankItemsByLargestValue,
    summarizeAttributionStatuses,
} from "./mappers.ts";

export interface RegistroDetailSectionProps {
    initialDetail: RegistroDetailDto;
    initialAttribution: AttributionDto | null;
    initialAttributionError: string | null;
    compareCandidates: readonly RegistroStatsDto[];
    compareCandidatesTotal: number;
    initialMarket: MarketFilter;
    initialCompareTo?: number;
}

const INITIAL_VISIBLE_ITEMS = 10;

interface ItemsVisibilityToggleProps {
    total: number;
    expanded: boolean;
    onToggle: () => void;
}

function ItemsVisibilityToggle({ total, expanded, onToggle }: ItemsVisibilityToggleProps) {
    if (total <= INITIAL_VISIBLE_ITEMS) return null;
    return (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-[12px] text-muted">
                {expanded ? null : copy.registros.detail.topItemsNote(INITIAL_VISIBLE_ITEMS, total)}
            </p>
            <Button variant="secondary" size="sm" aria-expanded={expanded} onClick={onToggle}>
                {expanded
                    ? copy.registros.detail.showTopItems(INITIAL_VISIBLE_ITEMS)
                    : copy.registros.detail.showAllItems(total)}
            </Button>
        </div>
    );
}

const STATUS_BADGE_VARIANT: Record<AttributionItemDto["status"], BadgeVariant> = {
    new: "neutral",
    disappeared: "danger",
    retained: "muted",
};

function syncDetailUrl(market: MarketFilter, compareTo?: number) {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("market", market);
    if (compareTo !== undefined) {
        url.searchParams.set("compareTo", String(compareTo));
    } else {
        url.searchParams.delete("compareTo");
    }
    window.history.replaceState(window.history.state, "", url);
}

function getItemPriceNullReason(market: Market): string {
    return market === "gamerpay"
        ? copy.items.nullReasons.gamerpayNoPrice
        : copy.items.nullReasons.noPriceInLastRegistro;
}

export function RegistroDetailSection({
    initialDetail,
    initialAttribution,
    initialAttributionError,
    compareCandidates,
    compareCandidatesTotal,
    initialMarket,
    initialCompareTo,
}: RegistroDetailSectionProps) {
    const registroId = initialDetail.registro.registroId;
    const hydrated = useHydrated();
    const [market, setMarket] = useState<MarketFilter>(initialMarket);
    const [compareTo, setCompareTo] = useState<number | undefined>(initialCompareTo);
    const [detail, setDetail] = useState<RegistroDetailDto | null>(initialDetail);
    const [attribution, setAttribution] = useState<AttributionDto | null>(initialAttribution);
    const [detailStatus, setDetailStatus] = useState<"idle" | "loading" | "error">("idle");
    const [detailError, setDetailError] = useState<string | null>(null);
    const [attributionStatus, setAttributionStatus] = useState<"idle" | "loading" | "error">(
        initialAttributionError ? "error" : "idle",
    );
    const [attributionError, setAttributionError] = useState<string | null>(initialAttributionError);
    const [showAllAttributionItems, setShowAllAttributionItems] = useState(false);
    const [showAllDetailItems, setShowAllDetailItems] = useState(false);

    const detailAbortRef = useRef<AbortController | null>(null);
    const attributionAbortRef = useRef<AbortController | null>(null);

    useEffect(() => {
        return () => {
            detailAbortRef.current?.abort();
            attributionAbortRef.current?.abort();
        };
    }, []);

    const visibleMarkets = useMemo(() => getVisibleMarkets(market), [market]);

    const compareOptions = useMemo(
        () =>
            buildCompareOptions(compareCandidates, registroId, attribution?.baseline ?? null, compareTo !== undefined),
        [compareCandidates, registroId, attribution?.baseline, compareTo],
    );

    const rankedAttributionItems = useMemo(
        () => rankItemsByLargestValue(attribution?.items ?? [], visibleMarkets),
        [attribution?.items, visibleMarkets],
    );
    const visibleAttributionItems = showAllAttributionItems
        ? rankedAttributionItems
        : rankedAttributionItems.slice(0, INITIAL_VISIBLE_ITEMS);
    const rankedDetailItems = useMemo(
        () => rankItemsByLargestValue(detail?.items ?? [], visibleMarkets),
        [detail?.items, visibleMarkets],
    );
    const visibleDetailItems = showAllDetailItems
        ? rankedDetailItems
        : rankedDetailItems.slice(0, INITIAL_VISIBLE_ITEMS);

    const statusCounts = useMemo(() => summarizeAttributionStatuses(attribution?.items ?? []), [attribution?.items]);

    const loadAttribution = (nextMarket: MarketFilter, nextCompareTo: number | undefined) => {
        attributionAbortRef.current?.abort();
        const controller = new AbortController();
        attributionAbortRef.current = controller;
        setAttributionStatus("loading");
        setAttributionError(null);

        void fetchApi<AttributionDto>("/api/stats/attribution", {
            query: { registroId, market: nextMarket, compareTo: nextCompareTo },
            signal: controller.signal,
        }).then(
            nextAttribution => {
                if (controller.signal.aborted) return;
                setAttribution(nextAttribution);
                setAttributionStatus("idle");
                setAttributionError(null);
            },
            (err: unknown) => {
                if (controller.signal.aborted) return;
                const message = err instanceof ClientApiError ? err.message : copy.errors.api_unavailable;
                setAttribution(null);
                setAttributionStatus("error");
                setAttributionError(message);
            },
        );
    };

    const loadDetail = (nextMarket: MarketFilter) => {
        detailAbortRef.current?.abort();
        const controller = new AbortController();
        detailAbortRef.current = controller;
        setDetailStatus("loading");
        setDetailError(null);

        void fetchApi<RegistroDetailDto>(`/api/stats/registros/${registroId}`, {
            query: { market: nextMarket },
            signal: controller.signal,
        }).then(
            nextDetail => {
                if (controller.signal.aborted) return;
                setDetail(nextDetail);
                setDetailStatus("idle");
                setDetailError(null);
            },
            (err: unknown) => {
                if (controller.signal.aborted) return;
                const message = err instanceof ClientApiError ? err.message : copy.errors.api_unavailable;
                setDetail(null);
                setDetailStatus("error");
                setDetailError(message);
            },
        );
    };

    const handleMarketChange = (patch: Partial<FilterValues>) => {
        const nextMarket = (patch.market ?? market) as MarketFilter;
        setMarket(nextMarket);
        syncDetailUrl(nextMarket, compareTo);
        loadDetail(nextMarket);
        loadAttribution(nextMarket, compareTo);
    };

    const handleCompareChange = (rawValue: string) => {
        const nextCompareTo = rawValue ? Number(rawValue) : undefined;
        setCompareTo(nextCompareTo);
        syncDetailUrl(market, nextCompareTo);
        loadAttribution(market, nextCompareTo);
    };

    const attributionColumns = useMemo<DataTableColumn<AttributionItemDto>[]>(() => {
        const cols: DataTableColumn<AttributionItemDto>[] = [
            {
                key: "name",
                header: copy.registros.detail.colItem,
                sortable: true,
                sortValue: row => row.name,
                render: row => (
                    <div className="flex flex-col gap-0.5">
                        <a
                            href={`/items/${row.itemId}`}
                            className="font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:text-accent"
                        >
                            {row.name}
                        </a>
                        <span className="tnum text-[11px] text-muted">#{row.itemId}</span>
                    </div>
                ),
            },
            {
                key: "status",
                header: copy.registros.detail.colStatus,
                sortable: true,
                sortValue: row => row.status,
                render: row => (
                    <Badge variant={STATUS_BADGE_VARIANT[row.status]}>
                        {copy.registros.detail.statusLabels[row.status]}
                    </Badge>
                ),
            },
            {
                key: "quantity",
                header: copy.registros.detail.colQuantity,
                numeric: true,
                sortable: true,
                sortValue: row => row.quantity,
                render: row => <Value value={row.quantity} format="integer" />,
            },
        ];

        for (const m of visibleMarkets) {
            const marketName = copy.common.markets[m];
            cols.push({
                key: `impact-${m}`,
                header: copy.registros.detail.colContribution(marketName),
                numeric: true,
                sortable: true,
                sortValue: row => row.markets[m]?.value ?? null,
                render: row => {
                    const impact = row.markets[m];
                    if (!impact) {
                        return (
                            <Value
                                value={null}
                                format="signedMoney"
                                nullReason={
                                    m === "gamerpay"
                                        ? copy.registros.detail.gamerpayNoComparableTotals
                                        : copy.registros.detail.nullContribution
                                }
                            />
                        );
                    }
                    return (
                        <div className="flex flex-col items-end gap-0.5">
                            <Delta value={impact.value} kind="money" />
                            <Value
                                value={impact.sharePercent}
                                format="points"
                                nullReason={copy.registros.detail.nullSharePercent}
                                className="text-[12px] text-muted"
                            />
                        </div>
                    );
                },
            });
        }

        return cols;
    }, [visibleMarkets]);

    const detailItemColumns = useMemo<DataTableColumn<RegistroStatsItemDto>[]>(() => {
        const cols: DataTableColumn<RegistroStatsItemDto>[] = [
            {
                key: "name",
                header: copy.registros.detail.colItem,
                sortable: true,
                sortValue: row => row.name,
                render: row => (
                    <div className="flex flex-col gap-0.5">
                        <a
                            href={`/items/${row.itemId}`}
                            className="font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:text-accent"
                        >
                            {row.name}
                        </a>
                        <span className="tnum text-[11px] text-muted">#{row.itemId}</span>
                    </div>
                ),
            },
            {
                key: "quantity",
                header: copy.registros.detail.colQuantity,
                numeric: true,
                sortable: true,
                sortValue: row => row.quantity,
                render: row => <Value value={row.quantity} format="integer" />,
            },
        ];

        for (const m of visibleMarkets) {
            const marketName = copy.common.markets[m];
            cols.push({
                key: `${m}-price`,
                header: copy.registros.detail.colPrice(marketName),
                numeric: true,
                sortable: true,
                sortValue: row => row.markets[m]?.price ?? null,
                render: row => (
                    <Value
                        value={row.markets[m]?.price ?? null}
                        format="money"
                        nullReason={getItemPriceNullReason(m)}
                    />
                ),
            });
            cols.push({
                key: `${m}-value`,
                header: copy.registros.detail.colValue(marketName),
                numeric: true,
                sortable: true,
                sortValue: row => row.markets[m]?.value ?? null,
                render: row => (
                    <Value
                        value={row.markets[m]?.value ?? null}
                        format="money"
                        nullReason={getItemPriceNullReason(m)}
                    />
                ),
            });
        }

        return cols;
    }, [visibleMarkets]);

    const detailColSpan = visibleMarkets.length === 1 ? "col-span-12 lg:col-span-6" : "col-span-12 md:col-span-4";

    return (
        <div>
            <FilterBar
                values={{ market }}
                showMarket
                showRange={false}
                onChange={hydrated ? handleMarketChange : undefined}
                buildHref={
                    hydrated
                        ? undefined
                        : patch => buildPageHref(`/registros/${registroId}`, { market, compareTo }, patch)
                }
            />

            {detailError && (
                <ErrorState
                    title={copy.common.errorDefaultTitle}
                    description={detailError}
                    onRetry={() => loadDetail(market)}
                    className="mb-8"
                />
            )}

            {detail && (
                <section
                    aria-busy={detailStatus === "loading" ? "true" : undefined}
                    className={`mb-10 ${
                        detailStatus === "loading"
                            ? "opacity-60 transition-opacity duration-150 motion-reduce:transition-none"
                            : ""
                    }`}
                >
                    <SectionHeader
                        number="01"
                        title={copy.registros.detail.sectionTotals}
                        meta={
                            <span>
                                #{detail.registro.registroId} · {formatDateTime(detail.registro.date)}
                            </span>
                        }
                    />

                    <div className="swiss-grid gap-y-4">
                        {visibleMarkets.map(m => {
                            const marketChange = attribution?.baseline
                                ? (attribution.markets[m]?.totalChange ?? null)
                                : null;
                            return (
                                <div key={m} className={detailColSpan}>
                                    <div className="mb-2">
                                        <MarketLabel market={m} />
                                    </div>
                                    <Kpi
                                        label={copy.common.markets[m]}
                                        size={visibleMarkets.length === 1 ? "hero" : "default"}
                                        value={
                                            <Value
                                                value={detail.totals[m] ?? null}
                                                format="money"
                                                nullReason={getTotalNullReason(m)}
                                            />
                                        }
                                        delta={
                                            marketChange ? (
                                                <span className="inline-flex flex-wrap items-center gap-2">
                                                    <Delta value={marketChange.absolute} kind="money" />
                                                    <Delta
                                                        value={marketChange.percent}
                                                        kind="points"
                                                        nullReason={copy.registros.nullReasons.zeroBase}
                                                        className="text-[12px]"
                                                    />
                                                </span>
                                            ) : undefined
                                        }
                                    />
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            <section
                aria-busy={attributionStatus === "loading" ? "true" : undefined}
                className={`mb-10 ${
                    attributionStatus === "loading"
                        ? "opacity-60 transition-opacity duration-150 motion-reduce:transition-none"
                        : ""
                }`}
            >
                {attributionStatus === "loading" && (
                    <p role="status" className="sr-only">
                        {copy.common.loading}
                    </p>
                )}

                <SectionHeader
                    number="02"
                    title={copy.registros.detail.sectionAttribution}
                    meta={
                        attribution?.baseline ? (
                            <span>
                                {copy.registros.detail.comparedAgainst}:{" "}
                                <a
                                    href={`/registros/${attribution.baseline.registroId}`}
                                    className="text-ink underline decoration-rule-strong underline-offset-4 hover:text-accent"
                                >
                                    #{attribution.baseline.registroId} · {formatDateTime(attribution.baseline.date)}
                                </a>
                            </span>
                        ) : undefined
                    }
                />

                <form
                    method="get"
                    action={`/registros/${registroId}`}
                    className="mb-6 grid grid-cols-1 gap-4 border-b border-rule pb-5 md:grid-cols-12 md:items-end"
                >
                    {market !== "all" && <input type="hidden" name="market" value={market} />}
                    <div className="md:col-span-6 lg:col-span-5">
                        <Select
                            name="compareTo"
                            label={copy.registros.detail.compareToLabel}
                            options={compareOptions}
                            value={compareTo !== undefined ? String(compareTo) : ""}
                            hint={
                                compareCandidatesTotal > 100
                                    ? copy.registros.detail.compareLimitHint(compareCandidatesTotal)
                                    : undefined
                            }
                            onChange={event => handleCompareChange(event.currentTarget.value)}
                        />
                    </div>
                    <noscript>
                        <div className="md:col-span-3">
                            <button
                                type="submit"
                                className="inline-flex min-h-11 items-center border border-rule-strong bg-surface px-4 text-[13px] font-semibold text-ink hover:bg-paper"
                            >
                                {copy.common.confirm}
                            </button>
                        </div>
                    </noscript>
                </form>

                <form
                    method="get"
                    action={`/registros/${registroId}`}
                    className="mb-6 grid grid-cols-1 gap-4 border-b border-rule pb-5 md:grid-cols-12 md:items-end"
                >
                    {market !== "all" && <input type="hidden" name="market" value={market} />}
                    <div className="md:col-span-6 lg:col-span-5">
                        <TextField
                            name="compareTo"
                            label={copy.registros.detail.compareToIdLabel}
                            inputMode="numeric"
                            pattern="[0-9]{1,19}"
                            autoComplete="off"
                            required
                        />
                    </div>
                    <div className="md:col-span-3">
                        <Button type="submit" variant="secondary">
                            {copy.registros.detail.compareToIdSubmit}
                        </Button>
                    </div>
                </form>

                {attributionError ? (
                    <ErrorState
                        title={copy.common.errorDefaultTitle}
                        description={attributionError}
                        onRetry={() => loadAttribution(market, compareTo)}
                    />
                ) : attribution === null || !detail ? null : attribution.baseline === null ? (
                    <EmptyState
                        title={copy.registros.detail.firstRegistroTitle}
                        description={copy.registros.detail.firstRegistroDescription}
                    />
                ) : (
                    <>
                        {attribution.isApproximation && (
                            <div className="mb-5">
                                <ApproxIndicator reason={copy.registros.detail.approxAttributionExplanation} showText />
                            </div>
                        )}

                        <div className="mb-6 flex flex-wrap items-center gap-3">
                            <Badge variant="muted">
                                {copy.registros.detail.statusLabels.retained}: {formatInteger(statusCounts.retained)}
                            </Badge>
                            <Badge variant="neutral">
                                {copy.registros.detail.statusLabels.new}: {formatInteger(statusCounts.new)}
                            </Badge>
                            <Badge variant="danger">
                                {copy.registros.detail.statusLabels.disappeared}:{" "}
                                {formatInteger(statusCounts.disappeared)}
                            </Badge>
                        </div>

                        <div className="mb-8 flex flex-col gap-8">
                            {visibleMarkets.map(m => {
                                const marketAttr = attribution.markets[m];
                                const steps = buildAttributionWaterfallSteps(detail, attribution, m);
                                const missingMessage =
                                    m === "gamerpay"
                                        ? copy.registros.detail.gamerpayNoComparableTotals
                                        : copy.registros.detail.noComparableTotals;

                                return (
                                    <div key={m} className="border-t border-rule pt-5">
                                        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
                                            <MarketLabel market={m} />
                                            {marketAttr && (
                                                <dl className="tnum m-0 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
                                                    <div>
                                                        <dt className="text-[11px] font-bold tracking-[0.02em] text-muted uppercase">
                                                            {copy.registros.detail.metricTotalChange}
                                                        </dt>
                                                        <dd className="m-0 mt-0.5 flex items-center gap-2">
                                                            {marketAttr.totalChange ? (
                                                                <>
                                                                    <Delta
                                                                        value={marketAttr.totalChange.absolute}
                                                                        kind="money"
                                                                    />
                                                                    <Delta
                                                                        value={marketAttr.totalChange.percent}
                                                                        kind="points"
                                                                        nullReason={copy.registros.nullReasons.zeroBase}
                                                                        className="text-[12px]"
                                                                    />
                                                                </>
                                                            ) : (
                                                                <Value
                                                                    value={null}
                                                                    format="signedMoney"
                                                                    nullReason={missingMessage}
                                                                />
                                                            )}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-[11px] font-bold tracking-[0.02em] text-muted uppercase">
                                                            {copy.registros.detail.metricEstimatedContributions}{" "}
                                                            <ApproxIndicator
                                                                reason={
                                                                    copy.registros.detail.approxAttributionExplanation
                                                                }
                                                            />
                                                        </dt>
                                                        <dd className="m-0 mt-0.5">
                                                            <Value
                                                                value={marketAttr.estimatedContributions}
                                                                format="signedMoney"
                                                            />
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-[11px] font-bold tracking-[0.02em] text-muted uppercase">
                                                            {copy.registros.detail.metricResidual}{" "}
                                                            <ApproxIndicator
                                                                reason={
                                                                    copy.registros.detail.approxAttributionExplanation
                                                                }
                                                            />
                                                        </dt>
                                                        <dd className="m-0 mt-0.5">
                                                            <Value
                                                                value={marketAttr.residual}
                                                                format="signedMoney"
                                                                nullReason={missingMessage}
                                                            />
                                                        </dd>
                                                    </div>
                                                </dl>
                                            )}
                                        </div>

                                        {steps.length > 0 ? (
                                            <WaterfallChart
                                                title={copy.registros.detail.waterfallTitle(copy.common.markets[m])}
                                                description={copy.registros.detail.waterfallDescription}
                                                steps={steps}
                                                formatValue={formatMoney}
                                                formatSignedValue={formatSignedMoney}
                                                valuePreset="money"
                                                yAxisLabel={copy.registros.detail.waterfallAxisLabel}
                                                status={attributionStatus === "loading" ? "loading" : "ready"}
                                                height={320}
                                            />
                                        ) : (
                                            <p className="m-0 border border-rule bg-surface px-4 py-4 text-[13px] text-muted">
                                                {missingMessage}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <div>
                            <h3 className="mb-3 text-[13px] font-bold tracking-[0.02em] text-muted uppercase">
                                {copy.registros.detail.attributionTableTitle}
                            </h3>
                            <DataTable
                                key={`attr-${market}-${attribution.baseline.registroId}`}
                                columns={attributionColumns}
                                rows={visibleAttributionItems}
                                rowKey={row => String(row.itemId)}
                                caption={copy.registros.detail.attributionTableCaption}
                                emptyState={
                                    <EmptyState
                                        title={copy.registros.detail.attributionTableTitle}
                                        description={copy.registros.detail.emptyAttributionItems}
                                    />
                                }
                            />
                            <ItemsVisibilityToggle
                                total={rankedAttributionItems.length}
                                expanded={showAllAttributionItems}
                                onToggle={() => setShowAllAttributionItems(prev => !prev)}
                            />
                        </div>
                    </>
                )}
            </section>

            {detail && (
                <section
                    aria-busy={detailStatus === "loading" ? "true" : undefined}
                    className={
                        detailStatus === "loading"
                            ? "opacity-60 transition-opacity duration-150 motion-reduce:transition-none"
                            : ""
                    }
                >
                    <SectionHeader
                        number="03"
                        title={copy.registros.detail.sectionItems}
                        meta={
                            detail.isApproximation ? (
                                <ApproxIndicator reason={copy.registros.detail.approxItemsExplanation} showText />
                            ) : undefined
                        }
                    />

                    <DataTable
                        key={`detail-items-${market}`}
                        columns={detailItemColumns}
                        rows={visibleDetailItems}
                        rowKey={row => String(row.itemId)}
                        caption={copy.registros.detail.itemsTableCaption}
                        emptyState={
                            <EmptyState
                                title={copy.registros.detail.emptyItemsTitle}
                                description={copy.registros.detail.emptyItemsDescription}
                            />
                        }
                    />
                    <ItemsVisibilityToggle
                        total={rankedDetailItems.length}
                        expanded={showAllDetailItems}
                        onToggle={() => setShowAllDetailItems(prev => !prev)}
                    />
                </section>
            )}
        </div>
    );
}
