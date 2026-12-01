import { z } from "astro/zod";
import { addCalendarYears, todayInMadrid } from "../calendar";
import { copy } from "../copy";

z.config({ jitless: true });

export const marketSchema = z.enum(["all", "steam", "gamerpay", "csfloat"], { error: copy.errors.invalidOption });
export const granularitySchema = z.enum(["day", "week", "month"], { error: copy.errors.invalidOption });
export const periodSchema = z.enum(["1d", "7d", "30d", "90d", "1y"], { error: copy.errors.invalidOption });

const decimalDigits = /^\d{1,19}$/;
const maxInt32 = 2147483647;
const maxInt64 = 9223372036854775807n;

function integerSchema(max: number) {
    return z.preprocess(
        value => (typeof value === "string" && decimalDigits.test(value) ? Number(value) : value),
        z
            .number({ error: copy.errors.invalidNumber })
            .int(copy.errors.invalidNumber)
            .min(1, copy.errors.invalidNumber)
            .max(max, copy.errors.invalidNumber),
    );
}

export const pageSchema = integerSchema(maxInt32);
export const pageSizeSchema = integerSchema(100);
export const limitSchema = integerSchema(100);
export const itemIdSchema = integerSchema(maxInt32);
export const registroIdSchema = z.union(
    [
        z.number().int().positive(),
        z
            .string()
            .refine(value => decimalDigits.test(value) && BigInt(value) >= 1n && BigInt(value) <= maxInt64)
            .transform(value => {
                const id = BigInt(value);
                return id <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(id) : id.toString();
            }),
    ],
    { error: copy.errors.invalidNumber },
);

const dateSchema = z.iso
    .date({ error: copy.errors.invalidDates })
    .refine(date => date >= "1900-01-01", copy.errors.invalidDates);
const market = { market: marketSchema.optional() };
const dates = { from: dateSchema.optional(), to: dateSchema.optional() };

function validateDateRange(q: DateQuery, ctx: z.RefinementCtx) {
    if (!q.from) return;

    const to = q.to ?? todayInMadrid();
    if (q.from > to) {
        ctx.addIssue({ code: "custom", path: [q.to ? "to" : "from"], message: copy.errors.datesOutOfOrder });
    } else if (q.from < "9995-01-01" && to > addCalendarYears(q.from, 5)) {
        ctx.addIssue({ code: "custom", path: ["to"], message: copy.errors.dateRangeExceeded });
    }
}

export const summaryQuerySchema = z.object({ ...market, ...dates }).superRefine(validateDateRange);
export const evolutionQuerySchema = z
    .object({
        ...market,
        ...dates,
        granularity: granularitySchema.optional(),
    })
    .superRefine(validateDateRange);
export const attributionQuerySchema = z
    .object({
        ...market,
        registroId: registroIdSchema,
        compareTo: registroIdSchema.optional(),
    })
    .refine(q => q.registroId !== q.compareTo, { path: ["compareTo"], error: copy.errors.sameRegistro });
export const marketsQuerySchema = summaryQuerySchema;
export const itemsQuerySchema = summaryQuerySchema;
export const itemHistoryQuerySchema = z
    .object({ ...market, ...dates, itemId: itemIdSchema })
    .superRefine(validateDateRange);
export const moversQuerySchema = z.object({
    ...market,
    period: periodSchema.optional(),
    limit: limitSchema.optional(),
});
export const compositionQuerySchema = summaryQuerySchema;
export const activityQuerySchema = z.object(dates).superRefine(validateDateRange);
export const registrosQuerySchema = z
    .object({
        ...market,
        ...dates,
        page: pageSchema.optional(),
        pageSize: pageSizeSchema.optional(),
    })
    .superRefine(validateDateRange);
export const registroDetailQuerySchema = z.object({ ...market, registroId: registroIdSchema });

export type DateQuery = { from?: string; to?: string };
export type SummaryQuery = z.infer<typeof summaryQuerySchema>;
export type EvolutionQuery = z.infer<typeof evolutionQuerySchema>;
export type AttributionQuery = z.infer<typeof attributionQuerySchema>;
export type MarketsQuery = z.infer<typeof marketsQuerySchema>;
export type ItemsQuery = z.infer<typeof itemsQuerySchema>;
export type ItemHistoryQuery = z.infer<typeof itemHistoryQuerySchema>;
export type MoversQuery = z.infer<typeof moversQuerySchema>;
export type CompositionQuery = z.infer<typeof compositionQuerySchema>;
export type ActivityQuery = z.infer<typeof activityQuerySchema>;
export type RegistrosQuery = z.infer<typeof registrosQuerySchema>;
export type RegistroDetailQuery = z.infer<typeof registroDetailQuerySchema>;
export type Query = Record<string, string | number | undefined>;

export function toSearchParams(query: Query): URLSearchParams {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) params.set(key, String(value));
    }
    return params;
}
