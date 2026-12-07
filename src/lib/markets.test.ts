import { describe, expect, it } from "vitest";
import { getOrderedMarkets, getVisibleMarkets, MARKET_ORDER } from "./markets.ts";

describe("market helpers", () => {
    it("orders present markets as steam, csfloat, buff", () => {
        expect(MARKET_ORDER).toEqual(["steam", "csfloat", "buff"]);
        expect(getOrderedMarkets({ buff: 1, steam: 2 })).toEqual(["steam", "buff"]);
        expect(getOrderedMarkets({ buff: null, csfloat: 0, steam: 3 })).toEqual(["steam", "csfloat", "buff"]);
    });

    it("expands the all filter to every market", () => {
        expect(getVisibleMarkets("all")).toEqual(["steam", "csfloat", "buff"]);
        expect(getVisibleMarkets("csfloat")).toEqual(["csfloat"]);
        expect(getVisibleMarkets("buff")).toEqual(["buff"]);
    });
});
