export type Market = "steam" | "csfloat" | "buff";
export type MarketFilter = Market | "all";
export type MarketMap<T> = Partial<Record<Market, T>>;
export type ClientType = "web" | "desktop" | "android" | "cli";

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
export type PortfolioChangeDto = { markets: MarketMap<ChangeDto | null> };
export type PortfolioMarketDto = {
    value: number | null;
    profitLoss: ChangeDto | null;
    drawdown: ChangeDto | null;
};
export type SummaryPeriod = "7d" | "30d" | "1y";
export type StatsSummaryDto = {
    invested: number | null;
    profitLossIsApproximation: boolean;
    distinctItems: number;
    units: number;
    registroCount: number;
    lastRegistro: RegistroPointDto | null;
    bestMarkets: Market[];
    markets: MarketMap<PortfolioMarketDto>;
    changes: Record<SummaryPeriod, PortfolioChangeDto | null>;
};

export type EvolutionPointDto = {
    registro: RegistroPointDto;
    values: MarketMap<number | null>;
    invested: number | null;
};
export type EvolutionDto = {
    points: EvolutionPointDto[];
    investedLine: number | null;
    isApproximation: boolean;
};

export type RegistroChangeDto = { baseline: RegistroPointDto; markets: MarketMap<ChangeDto | null> };
export type RegistroStatsDto = {
    registro: RegistroPointDto;
    totals: MarketMap<number | null>;
    previous: RegistroChangeDto | null;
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
    baseline: RegistroPointDto | null;
    isApproximation: boolean;
    items: AttributionItemDto[];
    markets: MarketMap<AttributionMarketDto>;
};

export type PageDto<T> = { page: number; pageSize: number; totalCount: number; items: T[] };
export type RegistrosPageDto = PageDto<RegistroStatsDto>;
export type ItemChangePeriod = "7d" | "30d";
export type ItemMarketDto = {
    price: number | null;
    value: number | null;
    profitLoss: ChangeDto | null;
    changes: Record<ItemChangePeriod, ChangeDto | null>;
    breakEven: number | null;
};
export type HoldingDto = {
    itemId: number;
    name: string;
    quantity: number;
    averagePurchasePrice: number | null;
    invested: number | null;
    markets: MarketMap<ItemMarketDto>;
};
export type ItemsDto = {
    registro: RegistroPointDto | null;
    baselines: Record<ItemChangePeriod, RegistroPointDto | null>;
    isApproximation: boolean;
    holdings: PageDto<HoldingDto>;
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

export type MoverDto = { itemId: number; name: string; quantity: number; change: ChangeDto };
export type MarketMoversDto = {
    risersByPercent: MoverDto[];
    fallersByPercent: MoverDto[];
};
export type MoversDto = {
    registro: RegistroPointDto | null;
    baseline: RegistroPointDto | null;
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
