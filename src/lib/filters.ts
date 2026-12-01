import { z } from "astro/zod";
import {
    granularitySchema,
    limitSchema,
    marketSchema,
    pageSchema,
    pageSizeSchema,
    periodSchema,
    registroIdSchema,
    toSearchParams,
    type DateQuery,
} from "./api/queries";
import { addCalendarDays, addCalendarYears, todayInMadrid } from "./calendar";

export { todayInMadrid } from "./calendar";

const rangeSchema = z.enum(["30d", "90d", "1y", "ytd", "all"]);
export type Range = z.infer<typeof rangeSchema>;
export type Granularity = z.infer<typeof granularitySchema> | "record";
export type Period = z.infer<typeof periodSchema>;

export function rangeToDates(range: Range, todayMadrid = todayInMadrid()): DateQuery {
    if (range === "all") return {};

    const from = {
        "30d": () => addCalendarDays(todayMadrid, -29),
        "90d": () => addCalendarDays(todayMadrid, -89),
        "1y": () => addCalendarDays(addCalendarYears(todayMadrid, -1), 1),
        ytd: () => todayMadrid.slice(0, 4) + "-01-01",
    }[range]();

    return { from, to: todayMadrid };
}

const filterSchemas = {
    market: marketSchema.catch("all"),
    range: rangeSchema.catch("all"),
    granularity: z.union([z.literal("record"), granularitySchema]).catch("record"),
    period: periodSchema.catch("7d"),
    limit: limitSchema.catch(10),
    page: pageSchema.catch(1),
    pageSize: pageSizeSchema.catch(50),
    compareTo: registroIdSchema.optional().catch(undefined),
};

export type FilterKey = keyof typeof filterSchemas;
export type PageFilters = { [K in FilterKey]: z.infer<(typeof filterSchemas)[K]> };

export function parsePageFilters<K extends FilterKey>(
    params: URLSearchParams,
    allowed: readonly K[],
): Pick<PageFilters, K> {
    return Object.fromEntries(
        allowed.map(key => {
            const values = params.getAll(key);
            return [key, filterSchemas[key].parse(values.length === 1 ? values[0] : undefined)];
        }),
    ) as Pick<PageFilters, K>;
}

export function buildPageHref(pathname: string, current: Partial<PageFilters>, patch: Partial<PageFilters>): string {
    const query = toSearchParams({ ...current, ...patch });
    return query.size ? pathname + "?" + query : pathname;
}
