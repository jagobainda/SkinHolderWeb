import type { APIContext } from "astro";
import { API_BASE_URL, API_TIMEOUT_MS } from "astro:env/server";
import { z } from "astro/zod";
import { resolveClientIp } from "../auth/client-ip";
import { refreshIfNeeded, refreshSession, sessionExpired } from "../auth/refresh";
import { accessTokenIsValid, getAuth, type AuthSession } from "../auth/session";
import { ApiError, readApiError } from "./errors";
import { toSearchParams, type Query } from "./queries";
import type { TokenResponse } from "./types";

type RequestOptions = { method?: string; query?: Query; body?: object };

const tokenSchema = z.object({
    accessToken: z.string().min(1),
    accessTokenExpiresAt: z.iso.datetime(),
    refreshToken: z.string().min(1),
    refreshTokenExpiresAt: z.iso.datetime(),
    sessionId: z.uuid(),
    user: z.object({ id: z.number().int().positive(), username: z.string() }),
});

async function requestApi<T>(
    context: APIContext,
    path: string,
    options: RequestOptions = {},
    accessToken?: string,
): Promise<T> {
    const url = new URL(API_BASE_URL);
    url.pathname = url.pathname.replace(/\/$/, "") + path;
    url.search = options.query ? toSearchParams(options.query).toString() : "";
    const headers = new Headers({
        Accept: "application/json",
        "X-Forwarded-For": resolveClientIp(context),
        "User-Agent": context.request.headers.get("user-agent") ?? "",
    });
    if (accessToken) headers.set("Authorization", "Bearer " + accessToken);
    if (options.body) headers.set("Content-Type", "application/json");
    const signal = AbortSignal.any([AbortSignal.timeout(API_TIMEOUT_MS), context.request.signal]);

    try {
        const response = await fetch(url, {
            method: options.method ?? "GET",
            headers,
            body: options.body ? JSON.stringify(options.body) : undefined,
            signal,
            redirect: "error",
        });

        if (!response.ok) throw await readApiError(response);
        return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
    } catch (error) {
        if (!signal.aborted && error instanceof ApiError) throw error;
        throw new ApiError(503, "api_unavailable");
    }
}

function parseTokens(value: unknown): TokenResponse {
    const result = tokenSchema.safeParse(value);
    if (!result.success || Date.parse(result.data.refreshTokenExpiresAt) <= Date.now()) {
        throw new ApiError(503, "api_unavailable");
    }
    return result.data;
}

export async function login(
    context: APIContext,
    body: { username: string; password: string; deviceName: string; turnstileToken: string },
): Promise<TokenResponse> {
    return parseTokens(await requestApi(context, "/auth/login", { method: "POST", body: { ...body, client: "web" } }));
}

export async function logout(context: APIContext, refreshToken: string): Promise<void> {
    await requestApi(context, "/auth/logout", { method: "POST", body: { refreshToken } });
}

function renewWith(context: APIContext) {
    return async (refreshToken: string) =>
        parseTokens(await requestApi(context, "/auth/refresh", { method: "POST", body: { refreshToken } }));
}

const prepared = new WeakMap<APIContext["request"], Promise<AuthSession | undefined>>();

export function prepareAuth(context: APIContext): Promise<AuthSession | undefined> {
    const cached = prepared.get(context.request);
    if (cached) return cached;

    const result = getAuth(context).then(auth =>
        auth ? refreshIfNeeded(context, auth, renewWith(context)) : undefined,
    );
    prepared.set(context.request, result);
    return result;
}

export async function authenticatedApi<T>(context: APIContext, path: string, options?: RequestOptions): Promise<T> {
    const initial = await prepareAuth(context);
    if (!initial) throw new ApiError(401, "session_expired");
    const auth = await getAuth(context);
    if (!auth) throw new ApiError(401, "session_expired");

    try {
        return await requestApi<T>(context, path, options, auth.accessToken);
    } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) throw error;
        const expired = !accessTokenIsValid(auth);
        const renewed = expired ? await refreshIfNeeded(context, auth, renewWith(context)) : undefined;
        try {
            const retryAuth = renewed ?? (await refreshSession(context, auth, renewWith(context), true));
            return await requestApi<T>(context, path, options, retryAuth.accessToken);
        } catch {
            return sessionExpired(context);
        }
    }
}
