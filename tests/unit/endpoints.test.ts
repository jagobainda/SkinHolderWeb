import type { APIRoute } from "astro";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as login } from "../../src/pages/auth/login";
import { POST as logout } from "../../src/pages/auth/logout";
import { GET as me } from "../../src/pages/api/account/me";
import { GET as settings } from "../../src/pages/api/account/settings";
import { GET as sessions } from "../../src/pages/api/account/sessions/index";
import { DELETE as revoke } from "../../src/pages/api/account/sessions/[sessionId]";
import { POST as logoutAll } from "../../src/pages/api/account/logout-all";
import { PUT as password } from "../../src/pages/api/account/password";
import { DELETE as removeAccount } from "../../src/pages/api/account/index";
import { GET as activity } from "../../src/pages/api/stats/activity";
import { GET as attribution } from "../../src/pages/api/stats/attribution";
import { GET as composition } from "../../src/pages/api/stats/composition";
import { GET as evolution } from "../../src/pages/api/stats/evolution";
import { GET as items } from "../../src/pages/api/stats/items/index";
import { GET as history } from "../../src/pages/api/stats/items/[itemId]/history";
import { GET as movers } from "../../src/pages/api/stats/movers";
import { GET as detail } from "../../src/pages/api/stats/registros/[registroId]";
import { GET as registros } from "../../src/pages/api/stats/registros/index";
import { GET as summary } from "../../src/pages/api/stats/summary";
import { makeContext, simulateFetch, tokens, upstreamCall } from "./context";

afterEach(() => vi.unstubAllGlobals());

type StatsCase = {
    handler: APIRoute;
    path: string;
    allowed: string;
    invalid: string;
    upstream?: string;
    params?: Record<string, string>;
    invalidParams?: Record<string, string>;
};

const statsCases: StatsCase[] = [
    {
        handler: summary,
        path: "summary",
        allowed: "market=steam&from=2024-02-29&to=2025-03-01",
        invalid: "market=external",
    },
    {
        handler: evolution,
        path: "evolution",
        allowed: "market=all&from=2024-02-29&to=2025-03-01",
        invalid: "from=2025-02-29",
    },
    {
        handler: attribution,
        path: "attribution",
        allowed: "market=steam&registroId=9223372036854775807&compareTo=7",
        invalid: "registroId=7&compareTo=7",
    },
    { handler: items, path: "items", allowed: "market=all", invalid: "from=2025-01-01&to=2024-01-01" },
    {
        handler: history,
        path: "items/8/history",
        allowed: "market=steam",
        invalid: "market=external",
        params: { itemId: "8" },
        invalidParams: { itemId: "2147483648" },
    },
    { handler: movers, path: "movers", allowed: "market=buff&period=90d&limit=3", invalid: "period=ytd" },
    { handler: composition, path: "composition", allowed: "market=all", invalid: "market=steam&market=all" },
    { handler: activity, path: "activity", allowed: "from=2023-02-25&to=2025-03-01", invalid: "from=1899-12-31" },
    { handler: registros, path: "registros", allowed: "market=steam&page=9&pageSize=80", invalid: "pageSize=101" },
    {
        handler: detail,
        path: "registros/3",
        allowed: "market=all",
        invalid: "market=external",
        params: { registroId: "3" },
        invalidParams: { registroId: "9223372036854775808" },
    },
];

describe("statistics endpoints", () => {
    it.each(statsCases)(
        "only forwards approved query parameters for $path",
        async ({ handler, path, allowed, params }) => {
            const { ctx } = makeContext(
                "/api/stats/" + path + "?" + allowed + "&foo=bar&authorization=hidden&cookie=hidden",
                { auth: tokens(), params },
            );
            const fetch = simulateFetch().mockResolvedValueOnce(
                Response.json(
                    path === "items" ? { holdings: { page: 1, pageSize: 100, totalCount: 0, items: [] } } : {},
                ),
            );

            expect((await handler(ctx)).status).toBe(200);
            expect(fetch).toHaveBeenCalledOnce();
            const call = upstreamCall(fetch.mock.calls[0]);
            const expected = new URLSearchParams(allowed);
            if (path === "items") {
                expected.set("page", "1");
                expected.set("pageSize", "100");
            }
            expect(call.url.pathname).toBe("/stats/" + path);
            expect(Object.fromEntries(call.url.searchParams)).toEqual(Object.fromEntries(expected));
        },
    );

    it.each(statsCases)(
        "validates input locally for $path",
        async ({ handler, path, invalid, params, invalidParams }) => {
            const fetch = simulateFetch();
            const { ctx } = makeContext("/api/stats/" + path + "?" + invalid, { auth: tokens(), params });
            const response = await handler(ctx);
            expect(response.status).toBe(400);
            expect(await response.json()).toMatchObject({ code: "validation_failed" });

            if (invalidParams) {
                const invalidRoute = makeContext("/api/stats/" + path, { auth: tokens(), params: invalidParams });
                expect((await handler(invalidRoute.ctx)).status).toBe(400);
            }
            expect(fetch).not.toHaveBeenCalled();
        },
    );

    it.each([
        { handler: attribution, path: "attribution?registroId=abc" },
        { handler: attribution, path: "attribution?registroId=7&compareTo=7a" },
        { handler: detail, path: "registros/abc", params: { registroId: "abc" } },
    ])("rejects non-numeric registro IDs in $path", async ({ handler, path, params }) => {
        const fetch = simulateFetch();
        const { ctx } = makeContext("/api/stats/" + path, { auth: tokens(), params });
        const response = await handler(ctx);
        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ code: "validation_failed" });
        expect(fetch).not.toHaveBeenCalled();
    });

    it("rejects ranges over five calendar years and accepts the boundary", async () => {
        const fetch = simulateFetch().mockResolvedValueOnce(Response.json({}));
        const invalid = makeContext("/api/stats/summary?from=2020-02-29&to=2025-03-01", { auth: tokens() });
        expect((await summary(invalid.ctx)).status).toBe(400);
        expect(fetch).not.toHaveBeenCalled();
        const valid = makeContext("/api/stats/summary?from=2020-02-29&to=2025-02-28", { auth: tokens() });
        expect((await summary(valid.ctx)).status).toBe(200);
        expect(fetch).toHaveBeenCalledOnce();
    });

    it("validates a future start date against the inferred end date", async () => {
        const { ctx } = makeContext("/api/stats/summary?from=9999-12-31", { auth: tokens() });
        const fetch = simulateFetch();
        expect((await summary(ctx)).status).toBe(400);
        expect(fetch).not.toHaveBeenCalled();
    });

    it("forwards market=buff once in an upstream GET without a body", async () => {
        const fetch = simulateFetch().mockResolvedValueOnce(Response.json({}));
        const accepted = makeContext("/api/stats/summary?market=buff", { auth: tokens() });
        expect((await summary(accepted.ctx)).status).toBe(200);
        expect(fetch).toHaveBeenCalledOnce();
        const request = new Request(...fetch.mock.calls[0]);
        expect(request.method).toBe("GET");
        expect(request.body).toBeNull();
        expect([...new URL(request.url).searchParams]).toEqual([["market", "buff"]]);
    });

    it.each(["market=unknown", "market=buff%26from%3D2026-01-01", "market=buff&market=steam"])(
        "rejects %s without calling the upstream API",
        async query => {
            const fetch = simulateFetch();
            const { ctx } = makeContext(`/api/stats/summary?${query}`, { auth: tokens() });
            const response = await summary(ctx);
            expect(response.status).toBe(400);
            expect(await response.json()).toMatchObject({ code: "validation_failed" });
            expect(fetch).not.toHaveBeenCalled();
        },
    );

    it("leaves omitted date parameters out of the upstream query", async () => {
        const { ctx } = makeContext("/api/stats/summary?market=all", { auth: tokens() });
        const fetch = simulateFetch().mockResolvedValueOnce(Response.json({}));
        expect((await summary(ctx)).status).toBe(200);
        expect(Object.fromEntries(upstreamCall(fetch.mock.calls[0]).url.searchParams)).toEqual({ market: "all" });
    });

    it("aggregates pages of 100 into a complete holdings response", async () => {
        const { ctx } = makeContext("/api/stats/items?page=9&pageSize=1&market=steam", { auth: tokens() });
        const baselines = { "7d": { registroId: 74, date: "2026-11-23T18:00:00+01:00" }, "30d": null };
        const upstreamPage = (page: number, ids: number[]) =>
            Response.json({
                registro: null,
                baselines,
                isApproximation: true,
                holdings: { page, pageSize: 100, totalCount: 101, items: ids.map(itemId => ({ itemId })) },
            });
        const fetch = simulateFetch()
            .mockResolvedValueOnce(
                upstreamPage(
                    1,
                    Array.from({ length: 100 }, (_, index) => index + 1),
                ),
            )
            .mockResolvedValueOnce(upstreamPage(2, [101]));
        const response = await items(ctx);
        const body = await response.json();

        expect(response.status).toBe(200);
        expect(body.holdings).toMatchObject({ page: 1, pageSize: 101, totalCount: 101 });
        expect(body.holdings.items.map((row: { itemId: number }) => row.itemId)).toEqual(
            Array.from({ length: 101 }, (_, index) => index + 1),
        );
        expect(body.baselines).toEqual(baselines);
        expect(fetch.mock.calls.map(call => upstreamCall(call).url.search)).toEqual([
            "?market=steam&page=1&pageSize=100",
            "?market=steam&page=2&pageSize=100",
        ]);
    });

    it.each([
        { difference: "registro", registroId: 78, baseline: null },
        { difference: "baseline", registroId: 77, baseline: { registroId: 74, date: "2026-11-23T18:00:00+01:00" } },
    ])("rejects pages with a different $difference", async ({ registroId, baseline }) => {
        const { ctx } = makeContext("/api/stats/items", { auth: tokens() });
        const upstreamPage = (id: number, sevenDayBaseline: typeof baseline, ids: number[]) =>
            Response.json({
                registro: { registroId: id, date: "2026-11-30T20:45:00+01:00" },
                baselines: { "7d": sevenDayBaseline, "30d": null },
                holdings: { totalCount: 101, items: ids.map(itemId => ({ itemId })) },
            });
        simulateFetch()
            .mockResolvedValueOnce(
                upstreamPage(
                    77,
                    null,
                    Array.from({ length: 100 }, (_, index) => index + 1),
                ),
            )
            .mockResolvedValueOnce(upstreamPage(registroId, baseline, [101]));
        const response = await items(ctx);
        expect(response.status).toBe(503);
        expect(await response.json()).toMatchObject({ code: "api_unavailable" });
    });

    it("fails safely above the aggregation cap", async () => {
        const { ctx } = makeContext("/api/stats/items", { auth: tokens() });
        const fetch = simulateFetch().mockResolvedValueOnce(
            Response.json({ holdings: { totalCount: 2001, items: [] } }),
        );
        const response = await items(ctx);
        expect(response.status).toBe(503);
        expect(await response.json()).toMatchObject({ code: "api_unavailable" });
        expect(fetch).toHaveBeenCalledOnce();
    });
});

function json(method: string, value: unknown): RequestInit {
    return { method, headers: { "content-type": "application/json" }, body: JSON.stringify(value) };
}

describe("authentication", () => {
    const credentials = {
        username: " test-user ",
        password: "example ",
        turnstileToken: "test-widget",
        returnTo: "//elsewhere.invalid",
    };

    it("regenerates then writes an auth session on success and returns only redirectTo", async () => {
        const { ctx, session } = makeContext("/auth/login", {
            id: crypto.randomUUID(),
            init: json("POST", credentials),
        });
        const initialId = session.sessionID;
        const fetch = simulateFetch().mockResolvedValueOnce(Response.json(tokens()));
        const response = await login(ctx);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ redirectTo: "/" });
        expect(session.sessionID).not.toBe(initialId);
        expect(session.regenerate).toHaveBeenCalledBefore(session.set);
        expect(upstreamCall(fetch.mock.calls[0]).body).toEqual({
            username: "test-user",
            password: "example ",
            turnstileToken: "test-widget",
            deviceName: "Navegador web",
            client: "web",
        });
    });

    it("returns a full translated lockout message without creating a session", async () => {
        const { ctx, session } = makeContext("/auth/login", { init: json("POST", credentials) });
        simulateFetch().mockResolvedValueOnce(
            Response.json({ code: "locked_out" }, { status: 429, headers: { "Retry-After": "180" } }),
        );
        const response = await login(ctx);
        expect(response.status).toBe(429);
        expect(await response.json()).toEqual({
            code: "locked_out",
            message: "Cuenta bloqueada temporalmente. Inténtalo de nuevo en 3 minutos.",
            retryAfterSeconds: 180,
        });
        expect(session.regenerate).not.toHaveBeenCalled();
        expect(session.set).not.toHaveBeenCalled();
    });

    it.each([
        [{ username: " " }, "validation_failed"],
        [{ username: "x".repeat(31) }, "validation_failed"],
        [{ password: "" }, "validation_failed"],
        [{ password: "x".repeat(129) }, "validation_failed"],
        [{ turnstileToken: undefined }, "turnstile_required"],
        [{ turnstileToken: "x".repeat(2049) }, "turnstile_failed"],
    ])("validates credentials locally %j", async (patch, code) => {
        const { ctx, session } = makeContext("/auth/login", { init: json("POST", { ...credentials, ...patch }) });
        const fetch = simulateFetch();
        const response = await login(ctx);
        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ code });
        expect(fetch).not.toHaveBeenCalled();
        expect(session.regenerate).not.toHaveBeenCalled();
    });

    it("rejects a declared JSON body above 16 KiB before calling the API", async () => {
        const body = JSON.stringify({ ...credentials, returnTo: "/" + "x".repeat(16 * 1024) });
        const headers = { "content-type": "application/json", "content-length": String(body.length) };
        const { ctx, session } = makeContext("/auth/login", { init: { method: "POST", headers, body } });
        const fetch = simulateFetch();
        const response = await login(ctx);
        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ code: "validation_failed" });
        expect(fetch).not.toHaveBeenCalled();
        expect(session.regenerate).not.toHaveBeenCalled();
    });

    it("stops reading a chunked JSON body without Content-Length once it exceeds 16 KiB", async () => {
        const chunk = new TextEncoder().encode("x".repeat(4 * 1024));
        const cancel = vi.fn();
        let pulled = 0;
        const body = new ReadableStream<Uint8Array>(
            {
                pull(controller) {
                    pulled++;
                    controller.enqueue(chunk);
                    if (pulled === 10) controller.close();
                },
                cancel,
            },
            { highWaterMark: 0 },
        );
        const init = { method: "POST", headers: { "content-type": "application/json" }, body, duplex: "half" };
        const { ctx, session } = makeContext("/auth/login", { init });
        const fetch = simulateFetch();
        const response = await login(ctx);
        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ code: "validation_failed" });
        expect(pulled).toBe(5);
        expect(cancel).toHaveBeenCalledOnce();
        expect(fetch).not.toHaveBeenCalled();
        expect(session.regenerate).not.toHaveBeenCalled();
    });

    it("sends the entire refresh token on a detached signal and confirms the API logout", async () => {
        const auth = { ...tokens(), refreshToken: "public-id.full-secret" };
        const controller = new AbortController();
        const { ctx, session } = makeContext("/auth/logout", {
            auth,
            init: { method: "POST", signal: controller.signal },
        });
        const fetch = simulateFetch().mockResolvedValueOnce(new Response(null, { status: 204 }));
        const response = await logout(ctx);
        controller.abort();
        const call = upstreamCall(fetch.mock.calls[0]);
        expect(response.status).toBe(303);
        expect(response.headers.get("Location")).toBe("/login?status=logged_out");
        expect(call.body).toEqual({ refreshToken: auth.refreshToken });
        expect(call.signal?.aborted).toBe(false);
        expect(session.destroy).toHaveBeenCalledOnce();
    });

    it.each([
        ["a network failure", () => Promise.reject(new TypeError("deadline"))],
        ["a rate limit", () => Promise.resolve(Response.json({ code: "rate_limited" }, { status: 429 }))],
    ])("clears the local session but reports an unconfirmed logout after %s", async (_, upstream) => {
        const { ctx, session } = makeContext("/auth/logout", { auth: tokens(), init: { method: "POST" } });
        simulateFetch().mockImplementationOnce(upstream);
        const response = await logout(ctx);
        expect(response.status).toBe(303);
        expect(response.headers.get("Location")).toBe("/login?status=logged_out_local");
        expect(session.destroy).toHaveBeenCalledOnce();
    });

    it("clears the cookie but reports an unconfirmed logout when reading the local session fails", async () => {
        const { ctx, session } = makeContext("/auth/logout", { init: { method: "POST" } });
        session.get.mockRejectedValueOnce(new Error("storage error"));
        const fetch = simulateFetch();

        const response = await logout(ctx);
        expect(response.status).toBe(303);
        expect(response.headers.get("Location")).toBe("/login?status=logged_out_local");
        expect(session.destroy).toHaveBeenCalledOnce();
        expect(fetch).not.toHaveBeenCalled();
    });
});

describe("account endpoints", () => {
    it.each([
        { handler: me, path: "me", target: "/auth/me" },
        { handler: settings, path: "settings", target: "/UserSettings" },
        { handler: sessions, path: "sessions", target: "/auth/sessions" },
    ])("strips all query parameters on $path", async ({ handler, path, target }) => {
        const { ctx } = makeContext("/api/account/" + path + "?foo=bar&userId=999", { auth: tokens() });
        const fetch = simulateFetch().mockResolvedValueOnce(Response.json({}));

        expect((await handler(ctx)).status).toBe(200);
        expect(upstreamCall(fetch.mock.calls[0]).url.pathname).toBe(target);
        expect(upstreamCall(fetch.mock.calls[0]).url.search).toBe("");
    });

    it.each([true, false])("revokes a session and clears locally only when current=%s", async current => {
        const auth = tokens();
        const sessionId = current ? auth.sessionId : crypto.randomUUID();
        const { ctx, session } = makeContext("/api/account/sessions/" + sessionId + "?foo=bar", {
            auth,
            params: { sessionId },
            init: { method: "DELETE" },
        });
        const fetch = simulateFetch().mockResolvedValueOnce(new Response(null, { status: 204 }));
        const response = await revoke(ctx);

        expect(await response.json()).toEqual({ loggedOut: current });
        expect(session.destroy).toHaveBeenCalledTimes(current ? 1 : 0);
        const call = upstreamCall(fetch.mock.calls[0]);
        expect(call.url.pathname).toBe("/auth/sessions/" + sessionId);
        expect(call.url.search).toBe("");
        expect(call.method).toBe("DELETE");
    });

    it("rejects a malformed session ID", async () => {
        const { ctx } = makeContext("/api/account/sessions/invalid", {
            auth: tokens(),
            params: { sessionId: "invalid" },
            init: { method: "DELETE" },
        });
        const fetch = simulateFetch();
        expect((await revoke(ctx)).status).toBe(400);
        expect(fetch).not.toHaveBeenCalled();
    });

    it("logs out all sessions using only the access token", async () => {
        const { ctx, session } = makeContext("/api/account/logout-all?foo=bar", {
            auth: tokens(),
            init: { method: "POST" },
        });
        const fetch = simulateFetch().mockResolvedValueOnce(new Response(null, { status: 204 }));
        const response = await logoutAll(ctx);
        expect(await response.json()).toEqual({ loggedOut: true });
        expect(upstreamCall(fetch.mock.calls[0])).toMatchObject({ method: "POST", body: undefined });
        expect(upstreamCall(fetch.mock.calls[0]).url.search).toBe("");
        expect(session.destroy).toHaveBeenCalledOnce();
    });

    it.each([
        { scenario: "without a Turnstile token", turnstileToken: undefined },
        { scenario: "with a 2048-character Turnstile token", turnstileToken: "x".repeat(2048) },
    ])("forwards only upstream password fields $scenario", async ({ turnstileToken }) => {
        const currentPassword = "current example";
        const newPassword = "updated example";
        const { ctx, session } = makeContext("/api/account/password?foo=bar", {
            auth: tokens(),
            init: json("PUT", {
                currentPassword,
                newPassword,
                confirmPassword: newPassword,
                turnstileToken,
                client: "desktop",
            }),
        });
        const fetch = simulateFetch().mockResolvedValueOnce(new Response(null, { status: 204 }));
        expect((await password(ctx)).status).toBe(204);
        const call = upstreamCall(fetch.mock.calls[0]);
        expect(call.url.pathname).toBe("/UserSettings/password");
        expect(call.url.search).toBe("");
        expect(call.method).toBe("PUT");
        expect(call.body).toStrictEqual({
            currentPassword,
            newPassword,
            ...(turnstileToken === undefined ? {} : { turnstileToken }),
        });
        expect(session.destroy).not.toHaveBeenCalled();
    });

    it("rejects a password change with a Turnstile token over 2048 characters", async () => {
        const { ctx } = makeContext("/api/account/password", {
            auth: tokens(),
            init: json("PUT", {
                currentPassword: "old password",
                newPassword: "updated example",
                confirmPassword: "updated example",
                turnstileToken: "x".repeat(2049),
            }),
        });
        const fetch = simulateFetch();
        const response = await password(ctx);

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
            code: "validation_failed",
            message: "Los datos introducidos no son válidos.",
            fieldErrors: { turnstileToken: "La verificación de seguridad ha fallado. Inténtalo de nuevo." },
        });
        expect(fetch).not.toHaveBeenCalled();
    });

    it.each([
        { currentPassword: "old password", newPassword: "updated example", confirmPassword: "mismatch" },
        { currentPassword: "another example", newPassword: "another example", confirmPassword: "another example" },
        { currentPassword: "old password", newPassword: "too short", confirmPassword: "too short" },
    ])("validates account password changes before fetching", async body => {
        const { ctx } = makeContext("/api/account/password", { auth: tokens(), init: json("PUT", body) });
        const fetch = simulateFetch();
        expect((await password(ctx)).status).toBe(400);
        expect(fetch).not.toHaveBeenCalled();
    });

    it("validates account deletion and only accepts the current password", async () => {
        const { ctx, session } = makeContext("/api/account?foo=bar", {
            auth: tokens(),
            init: json("DELETE", { currentPassword: "example", userId: 99 }),
        });
        const fetch = simulateFetch().mockResolvedValueOnce(new Response(null, { status: 204 }));
        const invalid = makeContext("/api/account", { auth: tokens(), init: json("DELETE", { currentPassword: "" }) });
        expect((await removeAccount(invalid.ctx)).status).toBe(400);
        expect(fetch).not.toHaveBeenCalled();
        const response = await removeAccount(ctx);
        expect(await response.json()).toEqual({ redirectTo: "/login?status=account_deleted" });
        expect(upstreamCall(fetch.mock.calls[0]).body).toEqual({ currentPassword: "example" });
        expect(upstreamCall(fetch.mock.calls[0]).url.search).toBe("");
        expect(session.destroy).toHaveBeenCalledOnce();
    });
});
