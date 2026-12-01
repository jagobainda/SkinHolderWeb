import { describe, expect, it } from "vitest";
import { getOrderedMarkets, getVisibleMarkets } from "./markets.ts";

describe("market helpers", () => {
    it("orders present markets as steam, gamerpay, csfloat", () => {
        expect(getOrderedMarkets({ csfloat: 1, steam: 2 })).toEqual(["steam", "csfloat"]);
        expect(getOrderedMarkets({ gamerpay: null, csfloat: 0, steam: 3 })).toEqual(["steam", "gamerpay", "csfloat"]);
    });

    it("expands the all filter to every market", () => {
        expect(getVisibleMarkets("all")).toEqual(["steam", "gamerpay", "csfloat"]);
        expect(getVisibleMarkets("csfloat")).toEqual(["csfloat"]);
    });
});
