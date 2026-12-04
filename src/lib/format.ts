const NULL_DISPLAY = "—";
const MINUS_SIGN = "\u2212";
const MADRID_TIME_ZONE = "Europe/Madrid";

const madridDateFormatter = new Intl.DateTimeFormat("es-ES", {
    timeZone: MADRID_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
});

const madridDateTimeFormatter = new Intl.DateTimeFormat("es-ES", {
    timeZone: MADRID_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
});

function isValidNumber(value: number | null | undefined): value is number {
    return typeof value === "number" && Number.isFinite(value);
}

function formatFixedComma(value: number, decimals: number): string {
    return value.toFixed(decimals).replace(".", ",");
}

function normalizeZero(value: number, decimals: number): number {
    const rounded = Number(value.toFixed(decimals));
    return Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
}

export function formatMoney(value: number | null | undefined): string {
    if (!isValidNumber(value)) return NULL_DISPLAY;
    const normalized = normalizeZero(value, 2);
    const sign = normalized < 0 ? "-" : "";
    return `${sign}${formatFixedComma(Math.abs(normalized), 2)} €`;
}

export function formatSignedMoney(value: number | null | undefined): string {
    if (!isValidNumber(value)) return NULL_DISPLAY;
    const normalized = normalizeZero(value, 2);
    if (normalized === 0) return `0,00 €`;
    const sign = normalized > 0 ? "+" : MINUS_SIGN;
    return `${sign}${formatFixedComma(Math.abs(normalized), 2)} €`;
}

export function formatPoints(value: number | null | undefined, decimals = 2): string {
    if (!isValidNumber(value)) return NULL_DISPLAY;
    const normalized = normalizeZero(value, decimals);
    const sign = normalized < 0 ? MINUS_SIGN : "";
    return `${sign}${formatFixedComma(Math.abs(normalized), decimals)} %`;
}

export function formatSignedPoints(value: number | null | undefined): string {
    if (!isValidNumber(value)) return NULL_DISPLAY;
    const normalized = normalizeZero(value, 2);
    if (normalized === 0) return `0,00 %`;
    const sign = normalized > 0 ? "+" : MINUS_SIGN;
    return `${sign}${formatFixedComma(Math.abs(normalized), 2)} %`;
}

export function formatRatio(value: number | null | undefined, decimals = 2): string {
    if (!isValidNumber(value)) return NULL_DISPLAY;
    const normalized = normalizeZero(value, decimals);
    const sign = normalized < 0 ? MINUS_SIGN : "";
    return `${sign}${formatFixedComma(Math.abs(normalized), decimals)}`;
}

export function formatInteger(value: number | null | undefined): string {
    if (!isValidNumber(value)) return NULL_DISPLAY;
    const rounded = Math.round(value);
    if (rounded === 0) return "0";
    const sign = rounded < 0 ? MINUS_SIGN : "";
    return `${sign}${Math.abs(rounded)}`;
}

export function formatHhi(value: number | null | undefined): string {
    if (!isValidNumber(value)) return NULL_DISPLAY;
    const normalized = normalizeZero(value, 3);
    const sign = normalized < 0 ? MINUS_SIGN : "";
    return `${sign}${formatFixedComma(Math.abs(normalized), 3)}`;
}

function getDateParts(formatter: Intl.DateTimeFormat, date: Date): Record<string, string> {
    const parts: Record<string, string> = {};
    for (const part of formatter.formatToParts(date)) {
        if (part.type !== "literal") {
            parts[part.type] = part.value;
        }
    }
    return parts;
}

function parseInstant(iso: string | null | undefined): Date | null {
    if (!iso || typeof iso !== "string") return null;
    const trimmed = iso.trim();
    if (!trimmed) return null;
    const timestamp = Date.parse(trimmed);
    if (Number.isNaN(timestamp)) return null;
    return new Date(timestamp);
}

export function formatDate(iso: string | null | undefined): string {
    const date = parseInstant(iso);
    if (!date) return NULL_DISPLAY;
    const parts = getDateParts(madridDateFormatter, date);
    return `${parts.day}/${parts.month}/${parts.year}`;
}

export function formatDateTime(iso: string | null | undefined): string {
    const date = parseInstant(iso);
    if (!date) return NULL_DISPLAY;
    const parts = getDateParts(madridDateTimeFormatter, date);
    const hour = parts.hour === "24" ? "00" : parts.hour;
    return `${parts.day}/${parts.month}/${parts.year} ${hour}:${parts.minute}`;
}

export function formatLocalDate(localIso: string | null | undefined): string {
    if (!localIso || typeof localIso !== "string") return NULL_DISPLAY;
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(localIso.trim());
    if (!match) return NULL_DISPLAY;
    const [, year, month, day] = match;
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    const probe = new Date(Date.UTC(y, m - 1, d));
    if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
        return NULL_DISPLAY;
    }
    return `${day}/${month}/${year}`;
}
