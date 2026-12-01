import { copy } from "../../lib/copy";
import {
    formatDate,
    formatDateTime,
    formatInteger,
    formatMoney,
    formatPoints,
    formatSignedMoney,
    formatSignedPoints,
} from "../../lib/format";
import type { ChartValuePreset } from "./types";

export {
    formatInteger as defaultFormatInteger,
    formatMoney as defaultFormatMoney,
    formatPoints as defaultFormatPercent,
    formatSignedMoney as defaultFormatSignedMoney,
    formatSignedPoints as defaultFormatSignedPercent,
};

const MADRID_TIME_ZONE = "Europe/Madrid";

const dateShortFormatter = new Intl.DateTimeFormat("es-ES", {
    timeZone: MADRID_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
});

const monthYearFormatter = new Intl.DateTimeFormat("es-ES", {
    timeZone: MADRID_TIME_ZONE,
    month: "short",
    year: "2-digit",
});

function formatFixedComma(value: number, decimals: number): string {
    return value.toFixed(decimals).replace(".", ",");
}

export function defaultFormatNumber(value: number): string {
    if (!Number.isFinite(value)) {
        return copy.charts.noDataDash;
    }
    const normalized = Object.is(value, -0) ? 0 : value;
    if (Math.abs(normalized) >= 10000) {
        return `${formatFixedComma(normalized / 1000, 1)}k`;
    }
    return Number.isInteger(normalized) ? String(normalized) : formatFixedComma(normalized, 2);
}

export function resolveValueFormatter(
    preset: ChartValuePreset = "number",
    custom?: (value: number) => string,
): (value: number) => string {
    if (custom) {
        return custom;
    }
    switch (preset) {
        case "money":
            return formatMoney;
        case "signedMoney":
            return formatSignedMoney;
        case "percent":
            return value => formatPoints(value);
        case "signedPercent":
            return formatSignedPoints;
        case "integer":
            return formatInteger;
        default:
            return defaultFormatNumber;
    }
}

function toIso(value: Date | string): string {
    if (!(value instanceof Date)) return value;
    return Number.isNaN(value.getTime()) ? "" : value.toISOString();
}

export function formatMadridDate(value: Date | string): string {
    return formatDate(toIso(value));
}

export function formatMadridDateTime(value: Date | string): string {
    return formatDateTime(toIso(value));
}

export function formatMadridAxisDate(date: Date, spanDays: number): string {
    if (Number.isNaN(date.getTime())) {
        return copy.charts.noDataDash;
    }
    if (spanDays > 180) {
        return monthYearFormatter.format(date).replace(".", "");
    }
    return dateShortFormatter.format(date);
}
