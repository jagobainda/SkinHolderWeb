import { describe, expect, it } from "vitest";
import { buildPageHref, parsePageFilters, rangeToDates, todayInMadrid } from "../../src/lib/filters";

describe("Madrid calendar filters", () => {
    it("uses dates in Madrid on either side of local midnight", () => {
        expect(todayInMadrid(new Date("2025-12-31T22:59:59Z"))).toBe("2025-12-31");
        expect(todayInMadrid(new Date("2025-12-31T23:00:00Z"))).toBe("2026-01-01");
        expect(todayInMadrid(new Date("2025-06-30T22:15:00Z"))).toBe("2025-07-01");
    });

    it("includes the end date in 30 and 90 day ranges", () => {
        expect(rangeToDates("30d", "2024-02-29")).toEqual({ from: "2024-01-31", to: "2024-02-29" });
        expect(rangeToDates("90d", "2024-02-29")).toEqual({ from: "2023-12-02", to: "2024-02-29" });
    });

    it("handles calendar years and January 1st", () => {
        expect(rangeToDates("1y", "2024-02-29")).toEqual({ from: "2023-03-01", to: "2024-02-29" });
        expect(rangeToDates("1y", "2025-02-28")).toEqual({ from: "2024-02-29", to: "2025-02-28" });
        expect(rangeToDates("ytd", "2026-01-01")).toEqual({ from: "2026-01-01", to: "2026-01-01" });
        expect(rangeToDates("all", "2026-01-01")).toEqual({});
    });

    it("parses allowed filters and falls back on invalid values", () => {
        const params = new URLSearchParams(
            "market=steam&range=90d&limit=0&page=3&pageSize=101&granularity=record&period=7d&compareTo=9",
        );
        expect(
            parsePageFilters(params, [
                "market",
                "range",
                "limit",
                "page",
                "pageSize",
                "granularity",
                "period",
                "compareTo",
            ]),
        ).toEqual({
            market: "steam",
            range: "90d",
            limit: 10,
            page: 3,
            pageSize: 50,
            granularity: "record",
            period: "7d",
            compareTo: 9,
        });
        expect(
            parsePageFilters(new URLSearchParams("market=all&market=steam&compareTo=-2"), ["market", "compareTo"]),
        ).toEqual({ market: "all", compareTo: undefined });
        expect(parsePageFilters(new URLSearchParams("compareTo=abc"), ["compareTo"])).toEqual({ compareTo: undefined });
    });

    it("builds a URL with filter patches and removes absent values", () => {
        expect(
            buildPageHref("/registros/7", { market: "steam", compareTo: 4 }, { market: "all", compareTo: undefined }),
        ).toBe("/registros/7?market=all");
    });
});
