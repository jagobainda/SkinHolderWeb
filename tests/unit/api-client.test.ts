import { afterEach, describe, expect, it, vi } from "vitest";
import { authenticatedApi, prepareAuth } from "../../src/lib/api/client";
import { ApiError } from "../../src/lib/api/errors";
import { refreshSession } from "../../src/lib/auth/refresh";
import { beginSessionWrite, destroySession } from "../../src/lib/auth/session";
import { makeContext, simulateFetch, tokens, upstreamCall } from "./context";

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const refreshPath = "/auth/refresh";
const resourcePath = "/stats/summary";
const challenge = () => new Response(null, { status: 401, headers: { "WWW-Authenticate": "Bearer" } });

it("sends a fixed allowlist of upstream headers and uses the caller's signal", async () => {
    const auth = tokens();
    const controller = new AbortController();
    const { ctx } = makeContext("/", {
        auth,
        init: {
            signal: controller.signal,
            headers: {
                "User-Agent": "Browser test",
                "X-Forwarded-For": "203.0.113.12",
                Authorization: "provided-by-browser",
                Cookie: "browser-session=test",
                "X-Internal": "untrusted",
            },
        },
    });
    const fetch = simulateFetch().mockResolvedValueOnce(Response.json({ registroCount: 0 }));
    expect(await authenticatedApi(ctx, resourcePath)).toEqual({ registroCount: 0 });
    const call = upstreamCall(fetch.mock.calls[0]);
    expect([...call.headers]).toEqual([
        ["accept", "application/json"],
        ["authorization", "Bearer " + auth.accessToken],
        ["user-agent", "Browser test"],
        ["x-forwarded-for", "127.0.0.1"],
    ]);
    controller.abort();
    expect(call.signal?.aborted).toBe(true);
});

it("shares an actual concurrent rotation and starts another flight once it settles", async () => {
    const first = tokens("first", 20);
    const second = tokens("second", 20);
    const third = tokens("third", 20);
    const id = crypto.randomUUID();
    const requests = Array.from({ length: 10 }, () => makeContext("/", { auth: first, id }));
    const firstResponse = Promise.withResolvers<Response>();
    const started = Promise.withResolvers<void>();
    const fetch = simulateFetch()
        .mockImplementationOnce(async () => {
            started.resolve();
            return firstResponse.promise;
        })
        .mockResolvedValueOnce(Response.json(third));

    const batch = Promise.all(requests.map(({ ctx }) => prepareAuth(ctx)));
    await started.promise;
    await Promise.resolve();
    expect(fetch).toHaveBeenCalledOnce();
    firstResponse.resolve(Response.json(second));
    expect(await batch).toEqual(Array(10).fill(second));
    expect(upstreamCall(fetch.mock.calls[0]).body).toEqual({ refreshToken: first.refreshToken });
    expect(requests.reduce((sum, { session }) => sum + session.set.mock.calls.length, 0)).toBe(1);

    const overlapping = makeContext("/", { auth: first, id });
    expect(await prepareAuth(overlapping.ctx)).toEqual(second);
    expect(fetch).toHaveBeenCalledOnce();

    beginSessionWrite(id)();
    const next = makeContext("/", { auth: second, id });
    expect(await prepareAuth(next.ctx)).toEqual(third);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(upstreamCall(fetch.mock.calls[1]).body).toEqual({ refreshToken: second.refreshToken });
    beginSessionWrite(id)();
});

it("keeps the shared refresh running when the leading request is aborted", async () => {
    const first = tokens("first", 20);
    const second = tokens("second");
    const id = crypto.randomUUID();
    const controller = new AbortController();
    const leader = makeContext("/", { auth: first, id, init: { signal: controller.signal } });
    const follower = makeContext("/", { auth: first, id });
    const response = Promise.withResolvers<Response>();
    const started = Promise.withResolvers<void>();
    const fetch = simulateFetch().mockImplementationOnce(async () => {
        started.resolve();
        return response.promise;
    });

    const results = Promise.all([prepareAuth(leader.ctx), prepareAuth(follower.ctx)]);
    await started.promise;
    controller.abort();
    expect(upstreamCall(fetch.mock.calls[0]).signal?.aborted).toBe(false);
    response.resolve(Response.json(second));
    expect(await results).toEqual([second, second]);
    expect(fetch).toHaveBeenCalledOnce();
    beginSessionWrite(id)();
});

it("reloads the stored session before refreshing after a 401 with an expired access token", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
        const first = tokens("first", 90);
        const second = tokens("second", 600);
        const id = crypto.randomUUID();
        const slow = makeContext("/", { auth: first, id });
        const rotating = makeContext("/", { auth: first, id });
        const fetch = simulateFetch().mockImplementation(async (input, init) => {
            const call = upstreamCall([input, init]);
            if (call.url.pathname === refreshPath) return Response.json(second);
            if (call.headers.get("Authorization") === "Bearer " + second.accessToken) {
                return Response.json({ ok: true });
            }
            return challenge();
        });

        expect(await prepareAuth(slow.ctx)).toEqual(first);
        vi.setSystemTime(Date.now() + 40_000);
        expect(await prepareAuth(rotating.ctx)).toEqual(second);
        beginSessionWrite(id)();
        slow.session.load.mockImplementationOnce(async () => {
            slow.session.set("auth", second, { ttl: 500 });
        });
        vi.setSystemTime(Date.now() + 60_000);

        await expect(authenticatedApi(slow.ctx, resourcePath)).resolves.toEqual({ ok: true });
        const refreshes = fetch.mock.calls.map(upstreamCall).filter(call => call.url.pathname === refreshPath);
        expect(refreshes.map(call => call.body)).toEqual([{ refreshToken: first.refreshToken }]);
        expect(slow.session.load).toHaveBeenCalledWith(id);
    } finally {
        vi.useRealTimers();
    }
});

it("cleans up a rejected flight before the next attempt", async () => {
    const auth = tokens("first", 20);
    const next = tokens("second");
    const { ctx, session } = makeContext("/", { auth });
    const renew = vi
        .fn<(token: string) => Promise<typeof auth>>()
        .mockRejectedValueOnce(new ApiError(503, "api_unavailable"))
        .mockResolvedValueOnce(next);
    await expect(refreshSession(ctx, auth, renew)).rejects.toMatchObject({ code: "api_unavailable" });
    await expect(refreshSession(ctx, auth, renew)).resolves.toEqual(next);
    expect(renew).toHaveBeenCalledTimes(2);
    beginSessionWrite(session.sessionID!)();
});

it("does not stage tokens if another request destroys the session during refresh", async () => {
    const auth = tokens("first", 20);
    const id = crypto.randomUUID();
    const leader = makeContext("/", { auth, id });
    const logout = makeContext("/", { auth, id });
    const response = Promise.withResolvers<Response>();
    const started = Promise.withResolvers<void>();
    simulateFetch().mockImplementationOnce(async () => {
        started.resolve();
        return response.promise;
    });

    const result = prepareAuth(leader.ctx);
    await started.promise;
    destroySession(logout.ctx);
    response.resolve(Response.json(tokens("rotated")));
    await expect(result).rejects.toMatchObject({ code: "session_expired" });
    expect(leader.session.set).not.toHaveBeenCalled();
    expect(leader.session.destroy).toHaveBeenCalledOnce();
});

describe("resource challenge", () => {
    it.each([
        [200, undefined],
        [401, { status: 401, code: "session_expired" }],
        [400, { status: 400, code: "invalid_current_password" }],
        [429, { status: 429, code: "locked_out", retryAfterSeconds: 120 }],
        [502, { status: 503, code: "api_unavailable" }],
    ])("refreshes and retries exactly once if the retry returns %i", async (retryStatus, expected) => {
        const first = tokens();
        const second = tokens("rotated");
        const { ctx, session } = makeContext("/", { auth: first });
        const id = session.sessionID!;
        const retryCode = { 400: "invalid_current_password", 429: "locked_out" }[retryStatus as 400 | 429];
        const fetch = simulateFetch()
            .mockResolvedValueOnce(challenge())
            .mockResolvedValueOnce(Response.json(second))
            .mockResolvedValueOnce(
                retryStatus === 200
                    ? Response.json({ ok: true })
                    : Response.json(retryCode ? { code: retryCode } : {}, {
                          status: retryStatus,
                          headers: { "Retry-After": "120" },
                      }),
            );

        const result = authenticatedApi(ctx, resourcePath);
        if (expected) {
            await expect(result).rejects.toMatchObject(expected);
        } else {
            await expect(result).resolves.toEqual({ ok: true });
        }
        expect(session.destroy).toHaveBeenCalledTimes(retryStatus === 401 ? 1 : 0);

        const calls = fetch.mock.calls.map(upstreamCall);
        expect(calls.map(call => call.url.pathname)).toEqual([resourcePath, refreshPath, resourcePath]);
        expect(fetch.mock.calls.map(([, init]) => init?.redirect)).toEqual(["error", "error", "error"]);
        expect(calls[0].headers.get("Authorization")).toBe("Bearer " + first.accessToken);
        expect(calls[1].headers.get("Authorization")).toBeNull();
        expect(calls[1].body).toEqual({ refreshToken: first.refreshToken });
        expect(calls[2].headers.get("Authorization")).toBe("Bearer " + second.accessToken);
        beginSessionWrite(id)();
    });

    it("does not reactivate the session when a second operation receives a late 401", async () => {
        const first = tokens();
        const second = tokens("rotated");
        const id = crypto.randomUUID();
        const leader = makeContext("/", { auth: first, id });
        const follower = makeContext("/", { auth: first, id });
        const delayed = Promise.withResolvers<Response>();
        const followerStarted = Promise.withResolvers<void>();

        const fetch = simulateFetch().mockImplementation(async (input, init) => {
            const call = upstreamCall([input, init]);
            if (call.url.pathname === refreshPath) return Response.json(second);
            if (call.headers.get("Authorization") === "Bearer " + second.accessToken)
                return Response.json({ ok: true });
            if (call.url.pathname === "/stats/evolution") {
                followerStarted.resolve();
                return delayed.promise;
            }
            return challenge();
        });

        const laterResult = authenticatedApi(follower.ctx, "/stats/evolution");
        await followerStarted.promise;
        await expect(authenticatedApi(leader.ctx, resourcePath)).resolves.toEqual({ ok: true });
        beginSessionWrite(id)();
        follower.session.load.mockImplementationOnce(async () => {
            follower.session.set("auth", second, { ttl: 500 });
        });
        delayed.resolve(challenge());
        await expect(laterResult).resolves.toEqual({ ok: true });
        expect(fetch.mock.calls.map(upstreamCall).filter(call => call.url.pathname === refreshPath)).toHaveLength(1);
    });

    it("rotates the follower's token when the shared flight only reloaded that same token", async () => {
        const first = tokens("first");
        const second = tokens("second");
        const third = tokens("third");
        const id = crypto.randomUUID();
        const stale = makeContext("/", { auth: first, id });
        const current = makeContext("/", { auth: second, id });
        const loading = Promise.withResolvers<void>();
        const loaded = Promise.withResolvers<void>();
        stale.session.load.mockImplementationOnce(async () => {
            loading.resolve();
            await loaded.promise;
            stale.session.set("auth", second, { ttl: 500 });
        });
        const fetch = simulateFetch().mockImplementation(async (input, init) => {
            const call = upstreamCall([input, init]);
            const authorization = call.headers.get("Authorization");
            if (call.url.pathname === refreshPath) return Response.json(third);
            if (authorization === "Bearer " + third.accessToken) return Response.json({ ok: "current" });
            if (call.url.pathname === resourcePath && authorization === "Bearer " + second.accessToken) {
                return Response.json({ ok: "stale" });
            }
            return challenge();
        });

        const staleResult = authenticatedApi(stale.ctx, resourcePath);
        await loading.promise;
        const currentResult = authenticatedApi(current.ctx, "/stats/evolution");
        await new Promise(resolve => setTimeout(resolve));
        loaded.resolve();

        await expect(staleResult).resolves.toEqual({ ok: "stale" });
        await expect(currentResult).resolves.toEqual({ ok: "current" });
        const refreshes = fetch.mock.calls.map(upstreamCall).filter(call => call.url.pathname === refreshPath);
        expect(refreshes.map(call => call.body)).toEqual([{ refreshToken: second.refreshToken }]);
        expect(stale.session.destroy).not.toHaveBeenCalled();
        expect(current.session.destroy).not.toHaveBeenCalled();
        beginSessionWrite(id)();
    });
});

describe("proactive rotation", () => {
    it("destroys the session on invalid_refresh_token", async () => {
        const { ctx, session } = makeContext("/", { auth: tokens("first", 40) });
        const fetch = simulateFetch().mockResolvedValueOnce(
            Response.json({ code: "invalid_refresh_token" }, { status: 401 }),
        );
        await expect(authenticatedApi(ctx, resourcePath)).rejects.toMatchObject({ code: "session_expired" });
        expect(session.destroy).toHaveBeenCalledOnce();
        expect(fetch).toHaveBeenCalledOnce();
    });

    it.each(["rate limit", "timeout", "server error"])("keeps a still valid access token after %s", async failure => {
        const auth = tokens("first", 40);
        const { ctx, session } = makeContext("/", { auth });
        const fetch = simulateFetch();
        if (failure === "rate limit") fetch.mockResolvedValueOnce(new Response(null, { status: 429 }));
        else if (failure === "timeout") fetch.mockRejectedValueOnce(new DOMException("deadline", "TimeoutError"));
        else fetch.mockResolvedValueOnce(new Response("upstream detail", { status: 500 }));
        fetch.mockResolvedValueOnce(Response.json({ ok: true }));

        await expect(authenticatedApi(ctx, resourcePath)).resolves.toEqual({ ok: true });
        expect(upstreamCall(fetch.mock.calls[1]).headers.get("Authorization")).toBe("Bearer " + auth.accessToken);
        expect(session.destroy).not.toHaveBeenCalled();
        expect(session.set).not.toHaveBeenCalled();
    });

    it.each(["rate limit", "timeout", "server error"])(
        "returns 503 without destroying an expired access session after %s",
        async failure => {
            const { ctx, session } = makeContext("/", { auth: tokens("first", -5) });
            const fetch = simulateFetch();
            if (failure === "rate limit")
                fetch.mockResolvedValueOnce(new Response(null, { status: 429, headers: { "Retry-After": "120" } }));
            else if (failure === "timeout") fetch.mockRejectedValueOnce(new DOMException("deadline", "TimeoutError"));
            else fetch.mockResolvedValueOnce(new Response("upstream detail", { status: 500 }));

            await expect(authenticatedApi(ctx, resourcePath)).rejects.toMatchObject({
                status: 503,
                code: "api_unavailable",
            });
            expect(fetch).toHaveBeenCalledOnce();
            expect(session.destroy).not.toHaveBeenCalled();
        },
    );

    it("maps a network failure during a resource request", async () => {
        const { ctx } = makeContext("/", { auth: tokens() });
        simulateFetch().mockRejectedValueOnce(new TypeError("private upstream network detail"));
        await expect(authenticatedApi(ctx, resourcePath)).rejects.toMatchObject({
            status: 503,
            code: "api_unavailable",
        });
    });
});
