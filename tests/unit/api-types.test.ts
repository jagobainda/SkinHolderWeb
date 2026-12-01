import { expect, expectTypeOf, it } from "vitest";
import type {
    ActivityDto,
    AttributionDto,
    CompositionDto,
    EvolutionDto,
    ItemHistoryDto,
    ItemsDto,
    MarketsDto,
    MoversDto,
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
import markets from "../fixtures/api/markets.json";
import movers from "../fixtures/api/movers.json";
import detail from "../fixtures/api/registro-detail.json";
import registros from "../fixtures/api/registros.json";
import empty from "../fixtures/api/summary-empty.json";
import summary from "../fixtures/api/summary.json";

it("matches public DTO property names to recorded API responses", () => {
    expectTypeOf<keyof ActivityDto>().toEqualTypeOf<keyof typeof activity>();
    expectTypeOf<keyof AttributionDto>().toEqualTypeOf<keyof typeof attribution>();
    expectTypeOf<keyof CompositionDto>().toEqualTypeOf<keyof typeof composition>();
    expectTypeOf<keyof EvolutionDto>().toEqualTypeOf<keyof typeof evolution>();
    expectTypeOf<keyof ItemHistoryDto>().toEqualTypeOf<keyof typeof history>();
    expectTypeOf<keyof ItemsDto>().toEqualTypeOf<keyof typeof items>();
    expectTypeOf<keyof MarketsDto>().toEqualTypeOf<keyof typeof markets>();
    expectTypeOf<keyof MoversDto>().toEqualTypeOf<keyof typeof movers>();
    expectTypeOf<keyof RegistroDetailDto>().toEqualTypeOf<keyof typeof detail>();
    expectTypeOf<keyof RegistrosPageDto>().toEqualTypeOf<keyof typeof registros>();
    expectTypeOf<keyof StatsSummaryDto>().toEqualTypeOf<keyof typeof summary>();
    expectTypeOf<keyof StatsSummaryDto>().toEqualTypeOf<keyof typeof empty>();
    expectTypeOf<keyof StatsSummaryDto["changes"]>().toEqualTypeOf<keyof typeof summary.changes>();
    expectTypeOf<keyof ItemsDto["baselines"]>().toEqualTypeOf<keyof typeof items.baselines>();
    expectTypeOf<keyof ItemsDto["holdings"]>().toEqualTypeOf<keyof typeof items.holdings>();
    expectTypeOf<keyof NonNullable<AttributionDto["markets"]["steam"]>>().toEqualTypeOf<
        keyof typeof attribution.markets.steam
    >();
    expect(Object.keys(summary).sort()).toEqual(Object.keys(empty).sort());
    expect(Object.keys(evolution.performance.steam.byPeriod).sort()).toEqual(["day", "month", "week"]);
    expect(Object.keys(items.holdings.items[0].markets.steam.changes).sort()).toEqual(["30d", "7d", "previous"]);
});

it("preserves observed nulls independently of absent market keys", () => {
    expect(empty.firstRegistro).toBeNull();
    expect(empty.lastRegistro).toBeNull();
    expect(empty.changes.total).toBeNull();
    expect(summary.markets.gamerpay.value).toBeNull();
    expect(summary.changes.previous?.markets.gamerpay).toBeNull();
    expect(markets.liquidation.gamerpay.saleFee).toBeNull();
    expect(items.holdings.items[0].markets.gamerpay.breakEven).toBeNull();
});
