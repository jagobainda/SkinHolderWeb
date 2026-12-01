import { copy } from "../../lib/copy/index.ts";
import {
    formatDate,
    formatDateTime,
    formatHhi,
    formatInteger,
    formatLocalDate,
    formatMoney,
    formatPoints,
    formatRatio,
    formatSignedMoney,
    formatSignedPoints,
} from "../../lib/format.ts";

export type ValueFormat =
    | "money"
    | "signedMoney"
    | "points"
    | "signedPoints"
    | "ratio"
    | "integer"
    | "hhi"
    | "date"
    | "datetime"
    | "localDate";

export interface ValueProps {
    value: number | string | null | undefined;
    format: ValueFormat;
    nullReason?: string;
    className?: string;
}

function formatValue(value: number | string | null | undefined, format: ValueFormat): string {
    if (value === null || value === undefined) return "—";
    if (format === "date") return formatDate(typeof value === "string" ? value : null);
    if (format === "datetime") return formatDateTime(typeof value === "string" ? value : null);
    if (format === "localDate") return formatLocalDate(typeof value === "string" ? value : null);
    if (typeof value !== "number") return "—";
    switch (format) {
        case "money":
            return formatMoney(value);
        case "signedMoney":
            return formatSignedMoney(value);
        case "points":
            return formatPoints(value);
        case "signedPoints":
            return formatSignedPoints(value);
        case "ratio":
            return formatRatio(value);
        case "integer":
            return formatInteger(value);
        case "hhi":
            return formatHhi(value);
    }
}

export function Value({ value, format, nullReason = copy.common.nullFallback, className = "" }: ValueProps) {
    const formatted = formatValue(value, format);
    const isNull = formatted === "—";

    if (isNull) {
        return (
            <span
                className={`tnum inline-flex items-baseline text-muted ${className}`.trim()}
                title={nullReason}
                data-numeric="true"
            >
                <span aria-hidden="true">—</span>
                <span className="sr-only">{nullReason}</span>
            </span>
        );
    }

    return (
        <span className={`tnum ${className}`.trim()} data-numeric="true">
            {formatted}
        </span>
    );
}
