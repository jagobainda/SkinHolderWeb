export type Market = "steam" | "gamerpay" | "csfloat";
export type MarketFilter = Market | "all";
export type MarketMap<T> = Partial<Record<Market, T>>;
export type ClientType = "web" | "desktop" | "android";

export type AuthUserDto = { id: number; username: string };
export type TokenResponse = {
    accessToken: string;
    accessTokenExpiresAt: string;
    refreshToken: string;
    refreshTokenExpiresAt: string;
    sessionId: string;
    user: AuthUserDto;
};
export type AuthMeDto = AuthUserDto & { createdAt: string; client: ClientType; sessionId: string };
export type AuthSessionDto = {
    id: string;
    client: ClientType;
    deviceName: string | null;
    ipAddress: string;
    userAgent: string | null;
    createdAt: string;
    lastUsedAt: string;
    expiresAt: string;
    current: boolean;
};
export type UserInfoDto = { userId: number; username: string; createdAt: string };

export type RegistroPointDto = { registroId: number; date: string };
export type ChangeDto = { absolute: number; percent: number | null };
export type PortfolioChangeDto = { baseline: RegistroPointDto; markets: MarketMap<ChangeDto | null> };
export type PriceExtremeDto = { registro: RegistroPointDto; value: number };
export type PortfolioMarketDto = {
    value: number | null;
    profitLoss: ChangeDto | null;
    maximum: PriceExtremeDto | null;
    minimum: PriceExtremeDto | null;
    drawdown: ChangeDto | null;
};
export type SummaryPeriod = "previous" | "7d" | "30d" | "90d" | "1y" | "total";
export type StatsSummaryDto = {
    invested: number;
    profitLossIsApproximation: boolean;
    distinctItems: number;
    units: number;
    registroCount: number;
    firstRegistro: RegistroPointDto | null;
    lastRegistro: RegistroPointDto | null;
    bestMarkets: Market[];
    markets: MarketMap<PortfolioMarketDto>;
    changes: Record<SummaryPeriod, PortfolioChangeDto | null>;
};

export type PerformancePeriod = "day" | "week" | "month";
export type EvolutionPointDto = {
    registro: RegistroPointDto;
    periodStart: string | null;
    values: MarketMap<number | null>;
};
export type DrawdownPointDto = { registro: RegistroPointDto; change: ChangeDto };
export type DrawdownEpisodeDto = {
    peak: RegistroPointDto;
    valley: RegistroPointDto;
    recovery: RegistroPointDto | null;
    change: ChangeDto;
};
export type PeriodReturnDto = { periodStart: string; close: RegistroPointDto; change: ChangeDto | null };
export type StreaksDto = { longestPositive: number; longestNegative: number; current: number };
export type PeriodPerformanceDto = {
    periods: PeriodReturnDto[];
    best: PeriodReturnDto | null;
    worst: PeriodReturnDto | null;
    volatility: number | null;
    positivePercent: number | null;
    streaks: StreaksDto;
};
export type MarketPerformanceDto = {
    drawdown: DrawdownPointDto[];
    maximumDrawdown: DrawdownEpisodeDto | null;
    byPeriod: Record<PerformancePeriod, PeriodPerformanceDto>;
};
export type EvolutionDto = {
    points: EvolutionPointDto[];
    investedLine: number;
    isApproximation: boolean;
    performance: MarketMap<MarketPerformanceDto>;
};

export type RegistroStatsDto = {
    registro: RegistroPointDto;
    totals: MarketMap<number | null>;
    previous: PortfolioChangeDto | null;
};
export type RegistroStatsItemDto = {
    itemId: number;
    name: string;
    quantity: number;
    markets: MarketMap<PricedHoldingDto>;
};
export type RegistroDetailDto = {
    registro: RegistroPointDto;
    totals: MarketMap<number | null>;
    isApproximation: boolean;
    items: RegistroStatsItemDto[];
};
export type AttributionImpactDto = { value: number; sharePercent: number | null };
export type AttributionItemDto = {
    itemId: number;
    name: string;
    quantity: number;
    status: "retained" | "new" | "disappeared";
    markets: MarketMap<AttributionImpactDto | null>;
};
export type AttributionMarketDto = {
    totalChange: ChangeDto | null;
    estimatedContributions: number;
    residual: number | null;
};
export type AttributionDto = {
    registro: RegistroPointDto;
    baseline: RegistroPointDto | null;
    isApproximation: boolean;
    items: AttributionItemDto[];
    markets: MarketMap<AttributionMarketDto>;
};

export type MarketPairDto = { market: Market; referenceMarket: Market; spread: number | null; ratio: number | null };
export type MarketComparisonPointDto = { registro: RegistroPointDto; comparisons: MarketPairDto[] };
export type ItemSpreadDto = { itemId: number; name: string; spread: number; prices: MarketMap<number | null> };
export type MarketSaleFeeDto = {
    basePercent: number;
    gamePercent: number | null;
    minimumFee: number | null;
    basis: "sellerProceeds" | "grossPrice";
};
export type LiquidationDto = {
    grossPricedValue: number | null;
    netValue: number | null;
    saleFee: MarketSaleFeeDto | null;
    pricedUnits: number;
    holdingUnits: number;
    unavailableReason: "marketClosed" | "noPrices" | null;
};
export type MarketsDto = {
    registro: RegistroPointDto | null;
    history: MarketComparisonPointDto[];
    winners: MarketMap<number>;
    comparableItems: number;
    tiedItems: number;
    topSpreads: ItemSpreadDto[];
    isLiquidationApproximation: boolean;
    liquidation: MarketMap<LiquidationDto>;
};

export type PageDto<T> = { page: number; pageSize: number; totalCount: number; items: T[] };
export type RegistrosPageDto = PageDto<RegistroStatsDto>;
export type ItemChangePeriod = "previous" | "7d" | "30d";
export type ItemMarketDto = {
    price: number | null;
    value: number | null;
    profitLoss: ChangeDto | null;
    weightPercent: number | null;
    changes: Record<ItemChangePeriod, ChangeDto | null>;
    maximumPrice: PriceExtremeDto | null;
    minimumPrice: PriceExtremeDto | null;
    breakEven: number | null;
};
export type HoldingDto = {
    itemId: number;
    name: string;
    quantity: number;
    averagePurchasePrice: number;
    invested: number;
    markets: MarketMap<ItemMarketDto>;
};
export type PositionGroupDto = { count: number; value: number; profitLoss: number };
export type PositionsDto = {
    profit: PositionGroupDto;
    loss: PositionGroupDto;
    breakEven: PositionGroupDto;
    unpricedCount: number;
};
export type ItemsDto = {
    registro: RegistroPointDto | null;
    baselines: Record<ItemChangePeriod, RegistroPointDto | null>;
    isApproximation: boolean;
    holdings: PageDto<HoldingDto>;
    positions: MarketMap<PositionsDto>;
};
export type PricedHoldingDto = { price: number | null; value: number | null };
export type ItemSnapshotDto = { registro: RegistroPointDto; markets: MarketMap<PricedHoldingDto> };
export type ItemHistoryDto = {
    itemId: number;
    name: string | null;
    quantity: number;
    isApproximation: boolean;
    history: ItemSnapshotDto[];
};

export type MoversPeriod = "1d" | "7d" | "30d" | "90d" | "1y";
export type MoverDto = { itemId: number; name: string; quantity: number; change: ChangeDto };
export type MarketMoversDto = {
    risersByPercent: MoverDto[];
    fallersByPercent: MoverDto[];
    risersByValue: MoverDto[];
    fallersByValue: MoverDto[];
};
export type MoversDto = {
    period: MoversPeriod;
    registro: RegistroPointDto | null;
    baseline: RegistroPointDto | null;
    isApproximation: boolean;
    markets: MarketMap<MarketMoversDto>;
};

export type ItemCategoryDto = {
    type: string;
    wear: string | null;
    isStatTrak: boolean;
    isSouvenir: boolean;
    weapon: string | null;
};
export type CompositionGroupDto = { group: string; items: number; units: number; value: number | null };
export type ParetoPointDto = { items: number; cumulativePercent: number };
export type ConcentrationDto = {
    top1Percent: number | null;
    top5Percent: number | null;
    top10Percent: number | null;
    hhi: number | null;
    pareto: ParetoPointDto[];
};
export type MarketCompositionDto = {
    groups: Record<"type" | "wear" | "statTrak" | "souvenir" | "weapon", CompositionGroupDto[]>;
    concentration: ConcentrationDto;
};
export type CompositionDto = {
    registro: RegistroPointDto | null;
    isApproximation: boolean;
    markets: MarketMap<MarketCompositionDto>;
};

export type ActivityBucketDto = { start: string; count: number };
export type ActivityGapDto = { from: RegistroPointDto; to: RegistroPointDto; hours: number };
export type SessionActivityGroupDto = {
    clientType: ClientType;
    device: string | null;
    count: number;
    firstLoginAt: string;
    lastLoginAt: string;
    lastUsedAt: string;
    activeCount: number;
};
export type SessionActivityDto = {
    byClientAndDevice: SessionActivityGroupDto[];
    byClient: SessionActivityGroupDto[];
    months: ActivityBucketDto[];
};
export type ActivityDto = {
    months: ActivityBucketDto[];
    days: ActivityBucketDto[];
    averageIntervalHours: number | null;
    longestGap: ActivityGapDto | null;
    sessions: SessionActivityDto;
};
