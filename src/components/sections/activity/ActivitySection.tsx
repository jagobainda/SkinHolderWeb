import { useMemo } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import { BarChart, CalendarHeatmap, CHART_TOKENS } from "../../charts/index.ts";
import {
    ArrowLink,
    Button,
    DataTable,
    EmptyState,
    ErrorState,
    FilterBar,
    Kpi,
    SectionHeader,
    Value,
    type DataTableColumn,
    type FilterValues,
} from "../../ui/index.ts";
import type { ActivityDto, RegistroPointDto, SessionActivityGroupDto } from "../../../lib/api/types.ts";
import { useFilteredData } from "../../../lib/client/use-filtered-data.ts";
import { copy } from "../../../lib/copy.ts";
import { buildPageHref, type Range } from "../../../lib/filters.ts";
import { formatDate, formatInteger, formatRatio } from "../../../lib/format.ts";
import { calendarBounds, hoursToDays, summarizeRegistros, toCalendarDays, toMonthlyBars } from "./activity-data.ts";

export type ActivityFilterQuery = { range: Range };

export interface ActivitySectionProps {
    initialActivity: ActivityDto | null;
    initialQuery: ActivityFilterQuery;
    initialError?: string | null;
}

const text = copy.activity;

function RegistroLink({ point }: { point: RegistroPointDto }) {
    return (
        <a
            href={`/registros/${point.registroId}`}
            className="tnum text-ink underline decoration-rule underline-offset-2 hover:text-accent hover:decoration-accent"
        >
            {formatDate(point.date)} · {text.summary.registroLink(point.registroId)}
        </a>
    );
}

function dateTimeColumn(
    key: "firstLoginAt" | "lastLoginAt" | "lastUsedAt",
    header: string,
): DataTableColumn<SessionActivityGroupDto> {
    return {
        key,
        header,
        align: "right",
        numeric: true,
        sortable: true,
        sortValue: row => row[key],
        render: row => <Value value={row[key]} format="datetime" />,
    };
}

const countColumns: DataTableColumn<SessionActivityGroupDto>[] = [
    {
        key: "count",
        header: text.sessions.count,
        numeric: true,
        sortable: true,
        sortValue: row => row.count,
        render: row => <Value value={row.count} format="integer" />,
    },
    {
        key: "activeCount",
        header: text.sessions.activeCount,
        numeric: true,
        sortable: true,
        sortValue: row => row.activeCount,
        render: row => <Value value={row.activeCount} format="integer" />,
    },
    dateTimeColumn("firstLoginAt", text.sessions.firstLoginAt),
    dateTimeColumn("lastLoginAt", text.sessions.lastLoginAt),
    dateTimeColumn("lastUsedAt", text.sessions.lastUsedAt),
];

const clientColumn: DataTableColumn<SessionActivityGroupDto> = {
    key: "client",
    header: text.sessions.client,
    emphasis: true,
    render: row => copy.account.clients[row.clientType],
};

const byClientColumns: DataTableColumn<SessionActivityGroupDto>[] = [clientColumn, ...countColumns];

const byDeviceColumns: DataTableColumn<SessionActivityGroupDto>[] = [
    clientColumn,
    {
        key: "device",
        header: text.sessions.device,
        sortable: true,
        sortValue: row => row.device,
        render: row => row.device ?? <Value value={null} format="integer" nullReason={text.sessions.deviceNull} />,
    },
    ...countColumns,
];

export function ActivitySection({ initialActivity, initialQuery, initialError = null }: ActivitySectionProps) {
    const hydrated = useHydrated();
    const {
        data: loaded,
        query,
        setQuery,
        status,
        error,
        retry,
    } = useFilteredData<ActivityDto | null, ActivityFilterQuery>("/api/stats/activity", initialQuery, initialActivity);
    const activity = error ? null : loaded;

    const monthlyBars = useMemo(() => toMonthlyBars(activity?.months ?? []), [activity]);
    const sessionMonthBars = useMemo(() => toMonthlyBars(activity?.sessions.months ?? []), [activity]);
    const calendarDays = useMemo(() => toCalendarDays(activity?.days ?? []), [activity]);
    const bounds = useMemo(() => calendarBounds(query.range), [query.range]);

    function changeRange(patch: Partial<FilterValues>) {
        if (patch.range) setQuery({ range: patch.range });
    }

    const activeError = error?.message ?? (activity === null ? initialError : null);
    const isLoading = status === "loading";
    const fullHistory = query.range === "all";

    return (
        <div>
            <FilterBar
                values={query}
                showMarket={false}
                showRange
                onChange={hydrated ? changeRange : undefined}
                buildHref={patch => buildPageHref("/actividad", query, patch)}
            />

            {isLoading && (
                <p role="status" aria-live="polite" className="mb-4 text-[12px] font-semibold text-muted">
                    {text.updating}
                </p>
            )}

            {activeError && (
                <div className="mb-8">
                    <ErrorState
                        title={text.errorTitle}
                        description={activeError}
                        onRetry={hydrated ? retry : undefined}
                    />
                </div>
            )}

            {activity && (
                <div className={`space-y-12 transition-opacity ${isLoading ? "opacity-60" : "opacity-100"}`}>
                    <RegistrosBlocks
                        activity={activity}
                        fullHistory={fullHistory}
                        hydrated={hydrated}
                        resetHref={buildPageHref("/actividad", query, { range: "all" })}
                        onReset={() => setQuery({ range: "all" })}
                        monthlyBars={monthlyBars}
                        calendarDays={calendarDays}
                        bounds={bounds}
                    />

                    <section>
                        <SectionHeader
                            number={activity.months.length === 0 ? "02" : "04"}
                            title={text.sessions.title}
                        />
                        <p className="mt-0 mb-6 max-w-prose text-[13px] text-muted">{text.sessions.retention}</p>
                        {activity.sessions.byClient.length === 0 ? (
                            <EmptyState title={text.sessions.emptyTitle} description={text.sessions.emptyDescription} />
                        ) : (
                            <div className="space-y-10">
                                <div>
                                    <h3 className="mt-0 mb-3 text-[15px] font-semibold text-ink">
                                        {text.sessions.byClientTitle}
                                    </h3>
                                    <DataTable
                                        columns={byClientColumns}
                                        rows={activity.sessions.byClient}
                                        rowKey={row => row.clientType}
                                        caption={text.sessions.byClientCaption}
                                    />
                                </div>
                                <div>
                                    <h3 className="mt-0 mb-3 text-[15px] font-semibold text-ink">
                                        {text.sessions.byDeviceTitle}
                                    </h3>
                                    <DataTable
                                        columns={byDeviceColumns}
                                        rows={activity.sessions.byClientAndDevice}
                                        rowKey={(row, index) => `${row.clientType}-${row.device ?? ""}-${index}`}
                                        caption={text.sessions.byDeviceCaption}
                                        initialSortKey="lastUsedAt"
                                        initialSortDirection="desc"
                                    />
                                </div>
                                <BarChart
                                    title={text.sessions.monthsTitle}
                                    description={text.sessions.monthsDescription}
                                    data={sessionMonthBars}
                                    valuePreset="integer"
                                    valueAxisLabel={text.sessions.monthsAxis}
                                    categoryLabel={text.monthLabel}
                                    colorToken={CHART_TOKENS.neutral}
                                />
                            </div>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
}

interface RegistrosBlocksProps {
    activity: ActivityDto;
    fullHistory: boolean;
    hydrated: boolean;
    resetHref: string;
    onReset: () => void;
    monthlyBars: ReturnType<typeof toMonthlyBars>;
    calendarDays: ReturnType<typeof toCalendarDays>;
    bounds: ReturnType<typeof calendarBounds>;
}

function RegistrosBlocks({
    activity,
    fullHistory,
    hydrated,
    resetHref,
    onReset,
    monthlyBars,
    calendarDays,
    bounds,
}: RegistrosBlocksProps) {
    if (activity.months.length === 0) {
        return (
            <section>
                <SectionHeader number="01" title={text.summary.title} />
                <EmptyState
                    title={fullHistory ? text.empty.noHistoryTitle : text.empty.noRangeTitle}
                    description={fullHistory ? text.empty.noHistoryDescription : text.empty.noRangeDescription}
                    action={
                        fullHistory ? undefined : hydrated ? (
                            <Button size="sm" onClick={onReset}>
                                {text.empty.resetRange}
                            </Button>
                        ) : (
                            <ArrowLink href={resetHref} accent>
                                {text.empty.resetRange}
                            </ArrowLink>
                        )
                    }
                />
            </section>
        );
    }

    const summary = summarizeRegistros(activity);
    const gap = activity.longestGap;
    const interval = activity.averageIntervalHours;

    return (
        <>
            <section>
                <SectionHeader number="01" title={text.summary.title} />
                <div className="swiss-grid">
                    <Kpi
                        className="col-span-12 lg:col-span-4"
                        size="hero"
                        label={text.summary.registros}
                        value={formatInteger(summary.registroCount)}
                    />
                    <div className="col-span-12 grid gap-x-5 sm:grid-cols-2 lg:col-span-8">
                        <Kpi label={text.summary.activeDays} value={formatInteger(summary.activeDays)} />
                        <Kpi label={text.summary.activeMonths} value={formatInteger(summary.activeMonths)} />
                        <Kpi
                            label={text.summary.averageInterval}
                            value={
                                interval === null ? (
                                    <Value value={null} format="ratio" nullReason={text.summary.twoRegistrosNeeded} />
                                ) : (
                                    text.summary.days(formatRatio(hoursToDays(interval)))
                                )
                            }
                            note={interval === null ? undefined : text.summary.hours(formatRatio(interval))}
                        />
                        <Kpi
                            label={text.summary.longestGap}
                            value={
                                gap === null ? (
                                    <Value value={null} format="ratio" nullReason={text.summary.twoRegistrosNeeded} />
                                ) : (
                                    text.summary.days(formatRatio(hoursToDays(gap.hours)))
                                )
                            }
                            note={
                                gap && (
                                    <span>
                                        {text.summary.hours(formatRatio(gap.hours))} · {text.summary.gapFrom}{" "}
                                        <RegistroLink point={gap.from} /> {text.summary.gapTo}{" "}
                                        <RegistroLink point={gap.to} />
                                    </span>
                                )
                            }
                        />
                    </div>
                </div>
            </section>

            <section>
                <SectionHeader number="02" title={text.months.title} />
                <BarChart
                    title={text.months.title}
                    description={text.months.description}
                    data={monthlyBars}
                    valuePreset="integer"
                    valueAxisLabel={text.months.axis}
                    categoryLabel={text.monthLabel}
                />
            </section>

            <section>
                <SectionHeader number="03" title={text.calendar.title} />
                <CalendarHeatmap
                    title={text.calendar.title}
                    description={text.calendar.description}
                    days={calendarDays}
                    fromDate={bounds.fromDate}
                    toDate={bounds.toDate}
                />
            </section>
        </>
    );
}
