import { describe, expect, it } from "vitest";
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
} from "./format.ts";

describe("formatMoney", () => {
    it("formats positive values without thousands separator using comma decimal", () => {
        expect(formatMoney(1234.5)).toBe("1234,50 €");
        expect(formatMoney(1000000.05)).toBe("1000000,05 €");
    });

    it("formats negative values with ASCII hyphen", () => {
        expect(formatMoney(-1234.5)).toBe("-1234,50 €");
    });

    it("normalizes zero and negative zero", () => {
        expect(formatMoney(0)).toBe("0,00 €");
        expect(formatMoney(-0)).toBe("0,00 €");
        expect(formatMoney(-0.001)).toBe("0,00 €");
    });

    it("returns em dash for null, undefined and non-finite inputs", () => {
        expect(formatMoney(null)).toBe("—");
        expect(formatMoney(undefined)).toBe("—");
        expect(formatMoney(Number.NaN)).toBe("—");
        expect(formatMoney(Number.POSITIVE_INFINITY)).toBe("—");
    });
});

describe("formatSignedMoney", () => {
    it("formats positive with + and negative with U+2212 minus", () => {
        expect(formatSignedMoney(12.3)).toBe("+12,30 €");
        expect(formatSignedMoney(-12.3)).toBe("\u221212,30 €");
        expect(formatSignedMoney(0)).toBe("0,00 €");
        expect(formatSignedMoney(-0.004)).toBe("0,00 €");
        expect(formatSignedMoney(null)).toBe("—");
    });
});

describe("formatPoints and formatSignedPoints", () => {
    it("treats API numbers as percentage points", () => {
        expect(formatPoints(7)).toBe("7,00 %");
        expect(formatPoints(-3.25)).toBe("\u22123,25 %");
        expect(formatPoints(0)).toBe("0,00 %");
        expect(formatPoints(null)).toBe("—");
    });

    it("formats signed percentage points with + and U+2212", () => {
        expect(formatSignedPoints(7)).toBe("+7,00 %");
        expect(formatSignedPoints(-0.3)).toBe("\u22120,30 %");
        expect(formatSignedPoints(0)).toBe("0,00 %");
        expect(formatSignedPoints(undefined)).toBe("—");
    });
});

describe("formatRatio, formatInteger and formatHhi", () => {
    it("formats ratios with comma decimal", () => {
        expect(formatRatio(1.25)).toBe("1,25");
        expect(formatRatio(-0.5)).toBe("\u22120,50");
        expect(formatRatio(1.2346, 3)).toBe("1,235");
        expect(formatRatio(null)).toBe("—");
    });

    it("formats integers without grouping", () => {
        expect(formatInteger(1234)).toBe("1234");
        expect(formatInteger(-42.6)).toBe("\u221243");
        expect(formatInteger(0)).toBe("0");
        expect(formatInteger(null)).toBe("—");
    });

    it("formats HHI values in 0..1 range to 3 decimals", () => {
        expect(formatHhi(0.25)).toBe("0,250");
        expect(formatHhi(1)).toBe("1,000");
        expect(formatHhi(0.1426)).toBe("0,143");
        expect(formatHhi(null)).toBe("—");
    });
});

describe("Madrid date and datetime formatters", () => {
    it("formats ISO strings with explicit Madrid offset", () => {
        expect(formatDate("2025-07-15T14:30:00+02:00")).toBe("15/07/2025");
        expect(formatDateTime("2025-07-15T14:30:00+02:00")).toBe("15/07/2025 14:30");
    });

    it("converts UTC Z instants to Europe/Madrid time", () => {
        expect(formatDateTime("2025-07-15T22:30:00Z")).toBe("16/07/2025 00:30");
        expect(formatDate("2025-07-15T22:30:00Z")).toBe("16/07/2025");
        expect(formatDateTime("2025-01-15T22:30:00Z")).toBe("15/01/2025 23:30");
    });

    it("handles March spring-forward DST transition in Europe/Madrid", () => {
        expect(formatDateTime("2025-03-30T00:30:00Z")).toBe("30/03/2025 01:30");
        expect(formatDateTime("2025-03-30T01:30:00Z")).toBe("30/03/2025 03:30");
        expect(formatDateTime("2025-03-30T01:45:00+01:00")).toBe("30/03/2025 01:45");
        expect(formatDateTime("2025-03-30T03:15:00+02:00")).toBe("30/03/2025 03:15");
    });

    it("handles October fall-back DST transition in Europe/Madrid", () => {
        expect(formatDateTime("2025-10-26T00:30:00Z")).toBe("26/10/2025 02:30");
        expect(formatDateTime("2025-10-26T01:30:00Z")).toBe("26/10/2025 02:30");
        expect(formatDateTime("2025-10-26T02:30:00+02:00")).toBe("26/10/2025 02:30");
        expect(formatDateTime("2025-10-26T02:30:00+01:00")).toBe("26/10/2025 02:30");
    });

    it("returns em dash for null or invalid ISO strings", () => {
        expect(formatDate(null)).toBe("—");
        expect(formatDateTime("")).toBe("—");
        expect(formatDateTime("not-a-date")).toBe("—");
    });
});

describe("formatLocalDate", () => {
    it("formats wall-clock local dates without timezone conversion", () => {
        expect(formatLocalDate("2024-03-15T00:00:00")).toBe("15/03/2024");
        expect(formatLocalDate("2024-10-27T23:59:59")).toBe("27/10/2024");
        expect(formatLocalDate("2024-01-05")).toBe("05/01/2024");
    });

    it("rejects invalid dates and null values", () => {
        expect(formatLocalDate(null)).toBe("—");
        expect(formatLocalDate("2024-02-30T00:00:00")).toBe("—");
        expect(formatLocalDate("invalid")).toBe("—");
    });
});
