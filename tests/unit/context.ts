import type { APIContext } from "astro";
import { vi } from "vitest";
import type { TokenResponse } from "../../src/lib/api/types";

export function tokens(token = "first", accessSeconds = 600): TokenResponse {
    return {
        accessToken: "access-" + token,
        accessTokenExpiresAt: new Date(Date.now() + accessSeconds * 1000).toISOString(),
        refreshToken: "refresh-" + token,
        refreshTokenExpiresAt: new Date(Date.now() + 604800000).toISOString(),
        sessionId: "bf8949a5-72d1-4385-9a52-3a45f20ec559",
        user: { id: 1, username: "test-user" },
    };
}

type Options = {
    auth?: TokenResponse;
    id?: string;
    init?: RequestInit;
    params?: APIContext["params"];
    routePattern?: APIContext["routePattern"];
};

export function makeContext(path: string, { auth, id, init, params, routePattern = path }: Options = {}) {
    let saved = auth;
    let sessionID = id ?? (saved ? crypto.randomUUID() : undefined);
    const session = {
        get sessionID() {
            return sessionID;
        },
        get: vi.fn(async () => saved),
        set: vi.fn((_key: string, value: TokenResponse, _options: { ttl: number }) => {
            saved = value;
            sessionID ??= crypto.randomUUID();
        }),
        destroy: vi.fn(() => {
            saved = undefined;
            sessionID = undefined;
        }),
        regenerate: vi.fn(async () => {
            sessionID = crypto.randomUUID();
        }),
        load: vi.fn(async (id: string) => {
            sessionID = id;
        }),
    };

    const url = new URL("https://skinholder.invalid" + path);
    const context = {
        url,
        request: new Request(url, init),
        params: params ?? {},
        clientAddress: "127.0.0.1",
        locals: {},
        isPrerendered: false,
        routePattern,
        session: session as unknown as NonNullable<APIContext["session"]>,
        redirect: (location, status = 302) => new Response(null, { status, headers: { Location: location } }),
        rewrite: async (path: Parameters<APIContext["rewrite"]>[0]) => new Response(String(path), { status: 404 }),
    } satisfies Pick<
        APIContext,
        | "url"
        | "request"
        | "params"
        | "clientAddress"
        | "locals"
        | "isPrerendered"
        | "routePattern"
        | "session"
        | "redirect"
        | "rewrite"
    >;
    const ctx = context as APIContext;
    return { ctx, session };
}

export function simulateFetch() {
    const fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal("fetch", fetch);
    return fetch;
}

export function upstreamCall(call: Parameters<typeof fetch>) {
    const [input, init] = call;
    return {
        url: new URL(String(input)),
        headers: new Headers(init?.headers),
        method: init?.method,
        signal: init?.signal,
        body: typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : undefined,
    };
}
