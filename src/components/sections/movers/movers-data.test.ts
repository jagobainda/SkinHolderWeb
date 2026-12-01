import { describe, expect, it } from "vitest";
import fixture from "../../../../tests/fixtures/api/movers.json";
import type { MarketMoversDto, MoversDto } from "../../../lib/api/types.ts";
import { buildMoverBars, getLimitOptions, getMoverList, hasMovers } from "./movers-data.ts";

const movers = fixture as unknown as MoversDto;
const steam = movers.markets.steam as MarketMoversDto;
const gamerpay = movers.markets.gamerpay as MarketMoversDto;

describe("movers bars", () => {
    it("puts the biggest risers first and the biggest fallers last by percent", () => {
        const bars = buildMoverBars(steam, "percent");
        expect(bars).toHaveLength(20);
        expect(bars[0]).toEqual({
            id: "13",
            label: "Five-SeveN | Angry Mob (Well-Worn)",
            value: 20.03676470588235,
            secondaryValue: "+13,08 €",
            colorToken: "var(--color-positive)",
        });
        expect(bars.at(-1)).toMatchObject({
            id: "7",
            value: -11.221719457013574,
            secondaryValue: "−12,40 €",
            colorToken: "var(--color-negative)",
        });
        expect(bars.slice(0, 10).every(bar => bar.value > 0)).toBe(true);
        expect(bars.slice(10).every(bar => bar.value < 0)).toBe(true);
    });

    it("uses the estimated value change for the value ranking", () => {
        const bars = buildMoverBars(steam, "value");
        expect(bars[0]).toMatchObject({ id: "5", value: 432, secondaryValue: "+12,05 %" });
        expect(bars.at(-1)).toMatchObject({ id: "14", value: -532.8 });
    });

    it("caps each side of the chart and skips rows without percentage", () => {
        expect(buildMoverBars(steam, "percent", 3)).toHaveLength(6);
        const withNull: MarketMoversDto = {
            ...steam,
            risersByPercent: [{ ...steam.risersByPercent[0], change: { absolute: 1, percent: null } }],
            fallersByPercent: [],
        };
        expect(buildMoverBars(withNull, "percent")).toEqual([]);
    });

    it("returns no bars for a market without movers", () => {
        expect(hasMovers(gamerpay)).toBe(false);
        expect(hasMovers(steam)).toBe(true);
        expect(buildMoverBars(gamerpay, "value")).toEqual([]);
    });
});

describe("movers lists and limits", () => {
    it("selects the ranking for each metric and direction", () => {
        expect(getMoverList(steam, "percent", "fallers")).toBe(steam.fallersByPercent);
        expect(getMoverList(steam, "value", "risers")).toBe(steam.risersByValue);
    });

    it("offers the standard limits plus the current one", () => {
        expect(getLimitOptions(10)).toEqual([5, 10, 25, 50]);
        expect(getLimitOptions(7)).toEqual([5, 7, 10, 25, 50]);
        expect(getLimitOptions(100)).toEqual([5, 10, 25, 50, 100]);
    });
});
