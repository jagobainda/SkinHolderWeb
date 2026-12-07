import { expect, expectTypeOf, it } from "vitest";
import type {
    ActivityDto,
    AttributionDto,
    CompositionDto,
    EvolutionDto,
    EvolutionPointDto,
    HoldingDto,
    ItemHistoryDto,
    ItemMarketDto,
    ItemsDto,
    MarketMoversDto,
    MoversDto,
    PortfolioChangeDto,
    PortfolioMarketDto,
    RegistroChangeDto,
    RegistroDetailDto,
    RegistrosPageDto,
    StatsSummaryDto,
} from "../../src/lib/api/types";
import activity from "../fixtures/api/activity.json";
import attribution from "../fixtures/api/attribution.json";
import composition from "../fixtures/api/composition.json";
import evolution from "../fixtures/api/evolution.json";
import history from "../fixtures/api/item-history.json";
import items from "../fixtures/api/items.json";
import movers from "../fixtures/api/movers.json";
import detail from "../fixtures/api/registro-detail.json";
import registros from "../fixtures/api/registros.json";
import empty from "../fixtures/api/summary-empty.json";
import summary from "../fixtures/api/summary.json";

type RecordedItemMarket = (typeof items.holdings.items)[number]["markets"]["steam"];

it("matches public DTO property names to recorded API responses", () => {
    expectTypeOf<keyof ActivityDto>().toEqualTypeOf<keyof typeof activity>();
    expectTypeOf<keyof AttributionDto>().toEqualTypeOf<keyof typeof attribution>();
    expectTypeOf<keyof CompositionDto>().toEqualTypeOf<keyof typeof composition>();
    expectTypeOf<keyof EvolutionDto>().toEqualTypeOf<keyof typeof evolution>();
    expectTypeOf<keyof ItemHistoryDto>().toEqualTypeOf<keyof typeof history>();
    expectTypeOf<keyof ItemsDto>().toEqualTypeOf<keyof typeof items>();
    expectTypeOf<keyof MoversDto>().toEqualTypeOf<keyof typeof movers>();
    expectTypeOf<keyof RegistroDetailDto>().toEqualTypeOf<keyof typeof detail>();
    expectTypeOf<keyof RegistrosPageDto>().toEqualTypeOf<keyof typeof registros>();
    expectTypeOf<keyof StatsSummaryDto>().toEqualTypeOf<keyof typeof summary>();
    expectTypeOf<keyof StatsSummaryDto>().toEqualTypeOf<keyof typeof empty>();
    expectTypeOf<keyof StatsSummaryDto["changes"]>().toEqualTypeOf<keyof typeof summary.changes>();
    expectTypeOf<keyof StatsSummaryDto["changes"]>().toEqualTypeOf<keyof typeof empty.changes>();
    expectTypeOf<keyof PortfolioChangeDto>().toEqualTypeOf<keyof (typeof summary.changes)["7d"]>();
    expectTypeOf<keyof PortfolioMarketDto>().toEqualTypeOf<keyof typeof summary.markets.steam>();
    expectTypeOf<keyof EvolutionPointDto>().toEqualTypeOf<keyof (typeof evolution.points)[number]>();
    expectTypeOf<keyof ItemsDto["baselines"]>().toEqualTypeOf<keyof typeof items.baselines>();
    expectTypeOf<keyof ItemsDto["holdings"]>().toEqualTypeOf<keyof typeof items.holdings>();
    expectTypeOf<keyof HoldingDto>().toEqualTypeOf<keyof (typeof items.holdings.items)[number]>();
    expectTypeOf<keyof ItemMarketDto>().toEqualTypeOf<keyof RecordedItemMarket>();
    expectTypeOf<keyof ItemMarketDto["changes"]>().toEqualTypeOf<keyof RecordedItemMarket["changes"]>();
    expectTypeOf<keyof MarketMoversDto>().toEqualTypeOf<keyof typeof movers.markets.steam>();
    expectTypeOf<keyof RegistroChangeDto>().toEqualTypeOf<
        keyof NonNullable<(typeof registros.items)[number]["previous"]>
    >();
    expectTypeOf<keyof NonNullable<AttributionDto["markets"]["steam"]>>().toEqualTypeOf<
        keyof typeof attribution.markets.steam
    >();
    expect(Object.keys(summary).sort()).toEqual(Object.keys(empty).sort());
});

it("preserves observed nulls independently of absent market keys", () => {
    expect(empty.lastRegistro).toBeNull();
    expect(empty.invested).toBeNull();
    expect(empty.changes).toEqual({ "7d": null, "30d": null, "1y": null });
    expect(Object.keys(summary.markets)).toEqual(["steam", "csfloat", "buff"]);
    expect(Object.keys(empty.markets)).toEqual(["steam", "csfloat", "buff"]);
    expect(items.holdings.items.find(item => item.itemId === 6)?.markets.buff.price).toBeNull();
    expect(items.holdings.items.find(item => item.itemId === 23)?.markets.buff.price).toBeNull();
    expect(items.holdings.items.find(item => item.itemId === 30)?.averagePurchasePrice).toBeNull();
    expect(items.holdings.items.find(item => item.itemId === 30)?.invested).toBeNull();
    expect(items.holdings.items.find(item => item.itemId === 30)?.markets.buff.breakEven).toBeNull();
    expect(evolution.points.find(point => point.registro.registroId === 12)?.values.buff).toBeNull();
    expect(evolution.points[0]?.invested).toBe(12043.61);
    expect(evolution.points[evolution.points.length - 1]?.invested).toBe(12048.71);
    expect(registros.items.find(item => item.registro.registroId === 54)?.totals.buff).toBeNull();
});

it("keeps the v2 approximation flags on the recorded API responses", () => {
    expect(history.isApproximation).toBe(false);
    expect(composition.isApproximation).toBe(false);
    expect(detail.isApproximation).toBe(false);
    expect(attribution.isApproximation).toBe(false);
    expect(evolution.isApproximation).toBe(true);
    expect(items.isApproximation).toBe(true);
    expect(summary.profitLossIsApproximation).toBe(true);
    expect(empty.profitLossIsApproximation).toBe(true);
});
