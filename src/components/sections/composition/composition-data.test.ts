import { describe, expect, it } from "vitest";
import fixture from "../../../../tests/fixtures/api/composition.json";
import type { CompositionDto, MarketCompositionDto } from "../../../lib/api/types.ts";
import {
    buildConcentrationRows,
    buildGroupBars,
    buildParetoItems,
    describeHhi,
    groupLabel,
    hhiSentence,
    orderGroups,
} from "./composition-data.ts";

const composition = fixture as unknown as CompositionDto;
const steam = composition.markets.steam as MarketCompositionDto;
const gamerpay = composition.markets.gamerpay as MarketCompositionDto;
const csfloat = composition.markets.csfloat as MarketCompositionDto;

describe("composition groups", () => {
    it("translates group literals and keeps unknown ones", () => {
        expect(groupLabel("type", "knife")).toBe("Cuchillo");
        expect(groupLabel("type", "weaponSkin")).toBe("Skin de arma");
        expect(groupLabel("wear", "FN")).toBe("Recién fabricado (FN)");
        expect(groupLabel("statTrak", "true")).toBe("Con StatTrak™");
        expect(groupLabel("souvenir", "false")).toBe("No Souvenir");
        expect(groupLabel("weapon", "none")).toBe("Sin arma");
        expect(groupLabel("weapon", "AK-47")).toBe("AK-47");
        expect(groupLabel("type", "unknownType")).toBe("unknownType");
    });

    it("ranks groups by the chosen metric", () => {
        const bars = buildGroupBars(steam.groups.type, "type", "value");
        expect(bars).toHaveLength(12);
        expect(bars[0]).toEqual({ id: "weaponSkin", label: "Skin de arma", value: 9921.82 });
        expect(bars.at(-1)).toMatchObject({ id: "graffiti", value: 1.35 });
        expect(buildGroupBars(steam.groups.type, "type", "units")[0]).toMatchObject({ id: "weaponSkin", value: 118 });
    });

    it("keeps the natural wear order", () => {
        expect(orderGroups(gamerpay.groups.wear, "wear", "units").map(group => group.group)).toEqual([
            "FN",
            "MW",
            "FT",
            "WW",
            "BS",
            "none",
        ]);
    });

    it("leaves groups without price out of the value chart but not out of the table", () => {
        expect(buildGroupBars(gamerpay.groups.type, "type", "value")).toEqual([]);
        expect(buildGroupBars(gamerpay.groups.type, "type", "items")).toHaveLength(12);
        expect(buildGroupBars(csfloat.groups.weapon, "weapon", "value")).toHaveLength(13);
        const rows = orderGroups(csfloat.groups.weapon, "weapon", "value");
        expect(rows).toHaveLength(14);
        expect(rows.at(-1)).toMatchObject({ group: "M4A4", value: null });
    });
});

describe("composition concentration", () => {
    it("maps pareto points without the origin and labels them by rank", () => {
        const items = buildParetoItems(steam.concentration.pareto);
        expect(items).toHaveLength(27);
        expect(items[0]).toEqual({ id: "1", label: "Top 1", cumulativePercent: 29.61342218745899 });
        expect(items.at(-1)).toMatchObject({ label: "Top 27", cumulativePercent: 100 });
        expect(buildParetoItems(gamerpay.concentration.pareto)).toEqual([]);
    });

    it("classifies the HHI with explained thresholds and its equivalent item count", () => {
        expect(describeHhi(0.1)?.level).toBe("low");
        expect(describeHhi(0.15)?.level).toBe("moderate");
        expect(describeHhi(0.25)?.level).toBe("moderate");
        expect(describeHhi(0.28)).toEqual({ level: "high", equivalentItems: 1 / 0.28 });
        expect(describeHhi(null)).toBeNull();
        expect(describeHhi(0)).toBeNull();
    });

    it("explains the HHI in plain language", () => {
        expect(hhiSentence(0.28)).toBe("0,280: concentración alta; equivale a tener ~3,6 items de igual peso.");
        expect(hhiSentence(steam.concentration.hhi)).toBe(
            "0,160: concentración moderada; equivale a tener ~6,2 items de igual peso.",
        );
        expect(hhiSentence(null)).toBeNull();
    });

    it("lists the concentration of every selected market", () => {
        const rows = buildConcentrationRows(composition);
        expect(rows.map(row => row.market)).toEqual(["steam", "gamerpay", "csfloat"]);
        expect(rows[0].top5Percent).toBeCloseTo(78.25494932118583);
        expect(rows[1]).toMatchObject({ hhi: null, top1Percent: null, pareto: [] });
    });
});
