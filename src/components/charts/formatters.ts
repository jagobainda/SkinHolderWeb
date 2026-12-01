import { copy } from "../../lib/copy";
import type { ChartValuePreset } from "./types";

const MADRID_TIME_ZONE = "Europe/Madrid";

const dateFormatter = new Intl.DateTimeFormat("es-ES", {
    timeZone: MADRID_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
});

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

const dateTimeFormatter = new Intl.DateTimeFormat("es-ES", {
    timeZone: MADRID_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
});

function formatFixedComma(value: number, decimals: number): string {
    return value.toFixed(decimals).replace(".", ",");
}

export function defaultFormatMoney(value: number): string {
    if (!Number.isFinite(value)) {
        return copy.charts.noDataDash;
    }
    const normalized = Object.is(value, -0) ? 0 : value;
    return `${formatFixedComma(normalized, 2)} €`;
}

export function defaultFormatSignedMoney(value: number): string {
    if (!Number.isFinite(value)) {
        return copy.charts.noDataDash;
    }
    if (value === 0) {
        return "0,00 €";
    }
    const sign = value > 0 ? "+" : "−";
    return `${sign}${formatFixedComma(Math.abs(value), 2)} €`;
}

export function defaultFormatPercent(value: number, decimals = 2): string {
    if (!Number.isFinite(value)) {
        return copy.charts.noDataDash;
    }
    const normalized = Object.is(value, -0) ? 0 : value;
    const sign = normalized < 0 ? "−" : "";
    return `${sign}${formatFixedComma(Math.abs(normalized), decimals)} %`;
}

export function defaultFormatSignedPercent(value: number, decimals = 2): string {
    if (!Number.isFinite(value)) {
        return copy.charts.noDataDash;
    }
    if (value === 0) {
        return `${formatFixedComma(0, decimals)} %`;
    }
    const sign = value > 0 ? "+" : "−";
    return `${sign}${formatFixedComma(Math.abs(value), decimals)} %`;
}

export function defaultFormatInteger(value: number): string {
    if (!Number.isFinite(value)) {
        return copy.charts.noDataDash;
    }
    return String(Math.round(value));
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
            return defaultFormatMoney;
        case "signedMoney":
            return defaultFormatSignedMoney;
        case "percent":
            return value => defaultFormatPercent(value, 2);
        case "signedPercent":
            return value => defaultFormatSignedPercent(value, 2);
        case "integer":
            return defaultFormatInteger;
        default:
            return defaultFormatNumber;
    }
}

export function formatMadridDate(value: Date | string): string {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
        return String(value);
    }
    return dateFormatter.format(date);
}

export function formatMadridDateTime(value: Date | string): string {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
        return String(value);
    }
    return dateTimeFormatter.format(date);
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
