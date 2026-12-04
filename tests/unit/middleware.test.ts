import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "../../src/lib/api/errors";
import { loadPageData } from "../../src/lib/api/page";
import { onRequest } from "../../src/middleware";
import { makeContext, simulateFetch, tokens } from "./context";

afterEach(() => vi.unstubAllGlobals());

async function runMiddleware(...args: Parameters<typeof onRequest>): Promise<Response> {
    const response = await onRequest(...args);
    if (!(response instanceof Response)) throw new Error("Expected middleware to return a response");
    return response;
}

it("skips prerendered routes", async () => {
    const { ctx, session } = makeContext("/cuenta");
    ctx.isPrerendered = true;
    const response = new Response("static");
    expect(await runMiddleware(ctx, async () => response)).toBe(response);
    expect(session.get).not.toHaveBeenCalled();
});

it("redirects an anonymous account page with a local returnTo", async () => {
    const { ctx } = makeContext("/cuenta?tab=sesiones");
    const response = await runMiddleware(ctx, async () => new Response("private"));
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/login?returnTo=%2Fcuenta%3Ftab%3Dsesiones");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
});

it("sends JSON for unknown API routes even when anonymous", async () => {
    const { ctx } = makeContext("/api/stats/no-existe", { routePattern: "/404" });
    const response = await runMiddleware(ctx, async () => new Response("not found", { status: 404 }));
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "not_found" });
    expect(response.headers.get("Content-Security-Policy")).toBe("default-src 'none'; frame-ancestors 'none'");
});

it("lets anonymous visitors see the SSR 404 and preserves Astro CSP", async () => {
    const { ctx } = makeContext("/missing", { routePattern: "/404" });
    const response = await runMiddleware(
        ctx,
        async () =>
            new Response("No encontrado", {
                status: 404,
                headers: { "Content-Type": "text/html", "Content-Security-Policy": "script-src 'self' 'sha256-hash'" },
            }),
    );
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Content-Security-Policy")).toBe("script-src 'self' 'sha256-hash'");
});

it.each(["/auth/login", "/auth/logout", "/api/account", "/cuenta"])(
    "enforces CSRF on %s and sets security headers",
    async path => {
        const { ctx } = makeContext(path, {
            init: { method: "POST", headers: { "Content-Type": "application/json" } },
        });
        const response = await runMiddleware(ctx, async () => new Response(null, { status: 204 }));
        expect(response.status).toBe(403);
        expect(response.headers.get("X-Frame-Options")).toBe("DENY");
        expect(await response.json()).toMatchObject({ code: "csrf_forbidden" });
    },
);

it("renders 500.astro under 503 when middleware cannot refresh an expired access token", async () => {
    const { ctx, session } = makeContext("/cuenta", { auth: tokens("first", -1) });
    simulateFetch().mockResolvedValueOnce(new Response("hidden upstream detail", { status: 500 }));
    const next = vi.fn(
        async () => new Response("Vuelve a intentarlo", { status: 500, headers: { "Content-Type": "text/html" } }),
    );
    const response = await runMiddleware(ctx, next);

    expect(next).toHaveBeenCalledExactlyOnceWith("/500");
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("Vuelve a intentarlo");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(session.destroy).not.toHaveBeenCalled();
});

it("keeps Retry-After and the full original URL when rendering the unavailable page", async () => {
    const { ctx } = makeContext("/movimientos?market=steam&range=90d", { auth: tokens("first", -1) });
    simulateFetch().mockResolvedValueOnce(new Response(null, { status: 429, headers: { "Retry-After": "120" } }));
    const response = await runMiddleware(ctx, async () => new Response("Vuelve a intentarlo", { status: 500 }));

    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("120");
    expect(ctx.locals.retryHref).toBe("/movimientos?market=steam&range=90d");
});

it("keeps Retry-After on a rate-limited page", async () => {
    const { ctx } = makeContext("/cuenta", { auth: tokens() });
    const response = await runMiddleware(ctx, async () => {
        throw new ApiError(429, "rate_limited", { retryAfterSeconds: 30 });
    });
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("30");
});

it("rewrites a missing resource from a page loader to the 404 page", async () => {
    const { ctx } = makeContext("/registros/999");
    const rewrite = vi.spyOn(ctx, "rewrite");
    const result = await loadPageData(ctx, () => {
        throw new ApiError(404, "not_found");
    });
    expect(result.ok).toBe(false);
    expect(rewrite).toHaveBeenCalledExactlyOnceWith("/404");
});

it("lets an unavailable error from a page loader reach middleware and preserves the user", async () => {
    const auth = tokens();
    const { ctx } = makeContext("/cuenta", { auth });
    const response = await runMiddleware(ctx, async payload => {
        if (payload === "/500") return new Response("Vuelve a intentarlo", { status: 500 });
        await loadPageData(ctx, () => {
            throw new ApiError(503, "api_unavailable");
        });
        return new Response("private");
    });

    expect(response.status).toBe(503);
    expect(ctx.locals.user).toEqual(auth.user);
    expect(await response.text()).toBe("Vuelve a intentarlo");
});

it("starts all named page loaders before any of them resolves", async () => {
    const { ctx } = makeContext("/");
    const first = Promise.withResolvers<number>();
    const second = Promise.withResolvers<string>();
    const left = vi.fn(() => first.promise);
    const right = vi.fn(() => second.promise);
    const result = loadPageData(ctx, { left, right });

    expect(left).toHaveBeenCalledOnce();
    expect(right).toHaveBeenCalledOnce();
    second.resolve("right");
    first.resolve(42);
    expect(await result).toEqual({ ok: true, data: { left: 42, right: "right" } });
});

it("returns a login response from a loader after reactive expiry", async () => {
    const { ctx } = makeContext("/movimientos?market=steam");
    const result = await loadPageData(ctx, async () => {
        throw new ApiError(401, "session_expired");
    });
    expect(result.ok).toBe(false);
    if (!result.ok)
        expect(result.response.headers.get("Location")).toBe("/login?returnTo=%2Fmovimientos%3Fmarket%3Dsteam");
});

it("returns an API bad request as the initial island error when requested", async () => {
    const { ctx } = makeContext("/movimientos");
    const failed = await loadPageData(
        ctx,
        async () => {
            throw new ApiError(400, "validation_failed");
        },
        { badRequestAsInitialError: true },
    );
    expect(failed).toEqual({ ok: true, data: { data: null, initialError: expect.any(String) } });

    const loaded = await loadPageData(ctx, () => 7, { badRequestAsInitialError: true });
    expect(loaded).toEqual({ ok: true, data: { data: 7, initialError: null } });
});
