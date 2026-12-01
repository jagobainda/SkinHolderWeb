import type { APIContext } from "astro";
import { destroySession, getAuth } from "../auth/session";
import { authenticatedApi } from "./client";
import { ApiError } from "./errors";
import {
    activityQuerySchema,
    attributionQuerySchema,
    compositionQuerySchema,
    evolutionQuerySchema,
    itemHistoryQuerySchema,
    itemsQuerySchema,
    marketsQuerySchema,
    moversQuerySchema,
    registroDetailQuerySchema,
    registrosQuerySchema,
    summaryQuerySchema,
    type ActivityQuery,
    type AttributionQuery,
    type CompositionQuery,
    type EvolutionQuery,
    type ItemHistoryQuery,
    type ItemsQuery,
    type MarketsQuery,
    type MoversQuery,
    type RegistroDetailQuery,
    type RegistrosQuery,
    type SummaryQuery,
} from "./queries";
import type {
    ActivityDto,
    AttributionDto,
    AuthMeDto,
    AuthSessionDto,
    CompositionDto,
    EvolutionDto,
    ItemHistoryDto,
    ItemsDto,
    MarketsDto,
    MoversDto,
    RegistroDetailDto,
    RegistrosPageDto,
    StatsSummaryDto,
    UserInfoDto,
} from "./types";

export function getSummary(ctx: APIContext, q: SummaryQuery) {
    return authenticatedApi<StatsSummaryDto>(ctx, "/stats/summary", { query: summaryQuerySchema.parse(q) });
}

export function getEvolution(ctx: APIContext, q: EvolutionQuery) {
    return authenticatedApi<EvolutionDto>(ctx, "/stats/evolution", { query: evolutionQuerySchema.parse(q) });
}

export function getAttribution(ctx: APIContext, q: AttributionQuery) {
    return authenticatedApi<AttributionDto>(ctx, "/stats/attribution", { query: attributionQuerySchema.parse(q) });
}

export function getMarkets(ctx: APIContext, q: MarketsQuery) {
    return authenticatedApi<MarketsDto>(ctx, "/stats/markets", { query: marketsQuerySchema.parse(q) });
}

const pageSize = 100;
const maxPages = 20;
const snapshotOf = (dto: ItemsDto) => JSON.stringify([dto.registro, dto.baselines, dto.holdings.totalCount]);

export async function getAllItems(ctx: APIContext, q: ItemsQuery): Promise<ItemsDto> {
    const query = itemsQuerySchema.parse(q);
    const getPage = (page: number) =>
        authenticatedApi<ItemsDto>(ctx, "/stats/items", { query: { ...query, page, pageSize } });
    const first = await getPage(1);
    const pages = Math.ceil(first.holdings.totalCount / pageSize);
    if (pages > maxPages) throw new ApiError(503, "api_unavailable");

    const items = [...first.holdings.items];
    for (let page = 2; page <= pages; page++) {
        const next = await getPage(page);
        if (snapshotOf(next) !== snapshotOf(first)) throw new ApiError(503, "api_unavailable");
        items.push(...next.holdings.items);
    }

    if (items.length !== first.holdings.totalCount || new Set(items.map(item => item.itemId)).size !== items.length) {
        throw new ApiError(503, "api_unavailable");
    }
    return { ...first, holdings: { ...first.holdings, pageSize: Math.max(pageSize, items.length), items } };
}

export function getItemHistory(ctx: APIContext, q: ItemHistoryQuery): Promise<ItemHistoryDto>;
export function getItemHistory(
    ctx: APIContext,
    itemId: ItemHistoryQuery["itemId"],
    q: ItemsQuery,
): Promise<ItemHistoryDto>;
export function getItemHistory(ctx: APIContext, item: ItemHistoryQuery | ItemHistoryQuery["itemId"], q?: ItemsQuery) {
    const { itemId, ...query } = itemHistoryQuerySchema.parse(typeof item === "object" ? item : { ...q, itemId: item });
    return authenticatedApi<ItemHistoryDto>(ctx, "/stats/items/" + itemId + "/history", { query });
}

export function getMovers(ctx: APIContext, q: MoversQuery) {
    return authenticatedApi<MoversDto>(ctx, "/stats/movers", { query: moversQuerySchema.parse(q) });
}

export function getComposition(ctx: APIContext, q: CompositionQuery) {
    return authenticatedApi<CompositionDto>(ctx, "/stats/composition", { query: compositionQuerySchema.parse(q) });
}

export function getActivity(ctx: APIContext, q: ActivityQuery) {
    return authenticatedApi<ActivityDto>(ctx, "/stats/activity", { query: activityQuerySchema.parse(q) });
}

export function getRegistros(ctx: APIContext, q: RegistrosQuery) {
    return authenticatedApi<RegistrosPageDto>(ctx, "/stats/registros", { query: registrosQuerySchema.parse(q) });
}

export function getRegistroDetail(ctx: APIContext, q: RegistroDetailQuery): Promise<RegistroDetailDto>;
export function getRegistroDetail(
    ctx: APIContext,
    registroId: RegistroDetailQuery["registroId"],
    q: Omit<RegistroDetailQuery, "registroId">,
): Promise<RegistroDetailDto>;
export function getRegistroDetail(
    ctx: APIContext,
    registro: RegistroDetailQuery | RegistroDetailQuery["registroId"],
    q?: Omit<RegistroDetailQuery, "registroId">,
) {
    const { registroId, ...query } = registroDetailQuerySchema.parse(
        typeof registro === "object" ? registro : { ...q, registroId: registro },
    );
    return authenticatedApi<RegistroDetailDto>(ctx, "/stats/registros/" + registroId, { query });
}

export function getMe(ctx: APIContext) {
    return authenticatedApi<AuthMeDto>(ctx, "/auth/me");
}

export function getSessions(ctx: APIContext) {
    return authenticatedApi<AuthSessionDto[]>(ctx, "/auth/sessions");
}

export async function revokeSession(ctx: APIContext, id: string): Promise<{ loggedOut: boolean }> {
    const current = (await getAuth(ctx))?.sessionId.toLowerCase();
    await authenticatedApi<void>(ctx, "/auth/sessions/" + encodeURIComponent(id), { method: "DELETE" });
    const loggedOut = id.toLowerCase() === current;
    if (loggedOut) destroySession(ctx);
    return { loggedOut };
}

export async function logoutAll(ctx: APIContext): Promise<{ loggedOut: true }> {
    await authenticatedApi<void>(ctx, "/auth/logout-all", { method: "POST" });
    destroySession(ctx);
    return { loggedOut: true };
}

export function getUserSettings(ctx: APIContext) {
    return authenticatedApi<UserInfoDto>(ctx, "/UserSettings");
}

export function changePassword(ctx: APIContext, body: { currentPassword: string; newPassword: string }) {
    const { currentPassword, newPassword } = body;
    return authenticatedApi<void>(ctx, "/UserSettings/password", {
        method: "PUT",
        body: { currentPassword, newPassword },
    });
}

export async function deleteAccount(
    ctx: APIContext,
    body: { currentPassword: string },
): Promise<{ redirectTo: string }> {
    await authenticatedApi<void>(ctx, "/UserSettings/account", {
        method: "DELETE",
        body: { currentPassword: body.currentPassword },
    });
    destroySession(ctx);
    return { redirectTo: "/login?status=account_deleted" };
}
