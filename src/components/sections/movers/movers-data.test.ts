import { describe, expect, it } from "vitest";
import fixture from "../../../../tests/fixtures/api/movers.json";
import type { MarketMoversDto, MoversDto } from "../../../lib/api/types.ts";
import { buildMoverBars, getLimitOptions, hasMovers } from "./movers-data.ts";

const movers = fixture as unknown as MoversDto;
const steam = movers.markets.steam as MarketMoversDto;
const buff = movers.markets.buff as MarketMoversDto;

describe("movers bars", () => {
    it("puts the biggest risers first and the biggest fallers last by percent", () => {
        const bars = buildMoverBars(steam, 10);
        expect(bars).toHaveLength(20);
        expect(bars[0]).toMatchObject({
            id: "13",
            label: "Five-SeveN | Angry Mob (Well-Worn)",
            secondaryValue: "+13,08 €",
        });
        expect(bars[0].value).toBeCloseTo(20.03676470588235, 10);
        expect(bars.at(-1)).toMatchObject({
            id: "7",
            secondaryValue: "−12,40 €",
        });
        expect(bars.at(-1)?.value).toBeCloseTo(-11.221719457013574, 10);
        expect(bars.slice(0, 10).every(bar => bar.value > 0)).toBe(true);
        expect(bars.slice(10).every(bar => bar.value < 0)).toBe(true);
    });

    it("caps each side of the chart and skips rows without percentage", () => {
        expect(buildMoverBars(steam)).toHaveLength(10);
        expect(buildMoverBars(steam, 3)).toHaveLength(6);
        const withNull: MarketMoversDto = {
            ...steam,
            risersByPercent: [{ ...steam.risersByPercent[0], change: { absolute: 1, percent: null } }],
            fallersByPercent: [],
        };
        expect(buildMoverBars(withNull)).toEqual([]);
    });

    it("builds bars for buff and returns no bars for a market without movers", () => {
        const emptyMarket: MarketMoversDto = { risersByPercent: [], fallersByPercent: [] };
        expect(hasMovers(buff)).toBe(true);
        expect(buildMoverBars(buff).length).toBeGreaterThan(0);
        expect(hasMovers(emptyMarket)).toBe(false);
        expect(hasMovers(steam)).toBe(true);
        expect(buildMoverBars(emptyMarket)).toEqual([]);
    });
});

describe("movers lists and limits", () => {
    it("offers 5 and 10 plus a lower limit from the URL", () => {
        expect(getLimitOptions(10)).toEqual([5, 10]);
        expect(getLimitOptions(7)).toEqual([5, 7, 10]);
        expect(getLimitOptions(100)).toEqual([5, 10]);
    });
});
