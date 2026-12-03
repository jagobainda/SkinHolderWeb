import { afterEach, describe, expect, it, vi } from "vitest";
import { isCsrfSafe } from "../../src/lib/auth/csrf";
import { resolveClientIp } from "../../src/lib/auth/client-ip";
import { deriveDeviceName } from "../../src/lib/auth/device-name";
import { sanitizeReturnTo } from "../../src/lib/auth/return-to";
import { beginSessionWrite, getAuth, hasSession, saveTokens } from "../../src/lib/auth/session";
import { makeContext, tokens } from "./context";

afterEach(() => vi.restoreAllMocks());

describe("CSRF", () => {
    const url = new URL("https://skinholder.invalid/account");
    const methods = ["GET", "HEAD", "OPTIONS", "POST", "PUT", "DELETE", "PATCH"];
    const types = [
        "application/json",
        "application/x-www-form-urlencoded",
        "multipart/form-data",
        "text/plain",
        undefined,
    ];
    const sites = ["same-origin", "same-site", "cross-site", "none", "", undefined];
    const origins = [url.origin, "https://other.invalid", "null", undefined];

    it.each(methods)("checks all header and content combinations for %s", method => {
        for (const type of types) {
            for (const site of sites) {
                for (const origin of origins) {
                    const headers = new Headers();
                    if (type !== undefined) headers.set("Content-Type", type);
                    if (site !== undefined) headers.set("Sec-Fetch-Site", site);
                    if (origin !== undefined) headers.set("Origin", origin);
                    const accepted =
                        ["GET", "HEAD", "OPTIONS"].includes(method) ||
                        site === "same-origin" ||
                        (site === undefined && origin === url.origin);

                    expect(
                        isCsrfSafe(new Request(url, { method, headers }), url),
                        JSON.stringify({ type, site, origin }),
                    ).toBe(accepted);
                }
            }
        }
    });
});

describe("returnTo", () => {
    it.each([
        "//evil.invalid",
        "/\\evil.invalid",
        "https://evil.invalid",
        "%2F%2Fevil.invalid",
        "/%5Cevil.invalid",
        "/a%0Ab",
        "/a\u0000b",
        "/a\u007fb",
        "javascript:alert(1)",
        "/%",
        "/%2Fevil.invalid",
        "/%2e%2e//evil.invalid",
        42,
        null,
        "/items/%E0%A4%A",
    ])("rejects unsafe input %j", value => expect(sanitizeReturnTo(value)).toBe("/"));

    it.each([
        "/items",
        "/cuenta?tab=sesiones",
        "/movimientos?market=steam&range=30d",
        "/items?q=arma%20rara",
        "/#main",
    ])("preserves local input %s", value => expect(sanitizeReturnTo(value)).toBe(value));
});

describe("client IP", () => {
    it.each(["203.0.113.8", "2001:db8::8", "::ffff:192.0.2.8"])("accepts one trusted IP %s", value => {
        const { ctx } = makeContext("/", { init: { headers: { "X-Real-IP": value, "X-Forwarded-For": "10.0.0.1" } } });
        expect(resolveClientIp(ctx, "x-real-ip")).toBe(value);
    });

    it.each([undefined, "", "bogus", "[::1]", "127.0.0.1:5000", "127.0.0.1, 10.0.0.1"])(
        "rejects %s without fallback",
        value => {
            const headers = new Headers({ "X-Forwarded-For": "10.0.0.1" });
            if (value !== undefined) headers.set("X-Real-IP", value);
            const { ctx } = makeContext("/", { init: { headers } });
            expect(() => resolveClientIp(ctx, "x-real-ip")).toThrow(
                expect.objectContaining({ status: 400, code: "invalid_client_ip" }),
            );
        },
    );

    it("uses the adapter address in local development", () => {
        const { ctx } = makeContext("/", { init: { headers: { "X-Forwarded-For": "10.0.0.1" } } });
        expect(resolveClientIp(ctx, "", false)).toBe("127.0.0.1");
    });

    it.each([undefined, ""])("fails closed in production when the trusted header is %j", header => {
        const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
        const { ctx } = makeContext("/", { init: { headers: { "X-Forwarded-For": "203.0.113.8" } } });
        expect(() => resolveClientIp(ctx, header, true)).toThrow(
            expect.objectContaining({ status: 500, code: "request_failed" }),
        );
        expect(log).toHaveBeenCalledOnce();
        expect(String(log.mock.calls[0][0])).not.toContain("203.0.113.8");
        log.mockRestore();
    });
});

describe("device name", () => {
    it.each([
        [
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            "Chrome en Windows",
        ],
        [
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
            "Edge en Windows",
        ],
        ["Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:134.0) Gecko/20100101 Firefox/134.0", "Firefox en macOS"],
        [
            "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
            "Safari en iPhone",
        ],
        [
            "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
            "Safari en iPad",
        ],
        ["Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0", "Firefox en Linux"],
        [
            "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
            "Samsung Internet en Android",
        ],
        [
            "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36",
            "Chrome en Android",
        ],
        [
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 CriOS/125.0.6422.80 Mobile/15E148 Safari/604.1",
            "Chrome en iPhone",
        ],
        [
            "Mozilla/5.0 (X11; CrOS x86_64 16002.55.0) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36",
            "Chrome en ChromeOS",
        ],
        [
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0",
            "Opera en Windows",
        ],
        [
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Epiphany/47.1",
            "Navegador en Linux",
        ],
        ["curl/8.9.0", "Navegador web"],
        [null, "Navegador web"],
    ] as const)("identifies %s", (agent, expected) => {
        const name = deriveDeviceName(agent);
        expect(name).toBe(expected);
        expect(name.length).toBeLessThanOrEqual(100);
    });
});

describe("session storage", () => {
    it("stores only the auth shape for no longer than the refresh expiry", async () => {
        vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-01T00:00:00Z"));
        const { ctx, session } = makeContext("/");
        const auth = { ...tokens(), refreshTokenExpiresAt: "2026-12-01T00:01:40.500Z", extraneous: "discarded" };
        saveTokens(ctx, auth);
        expect(session.set).toHaveBeenCalledWith(
            "auth",
            expect.not.objectContaining({ extraneous: expect.anything() }),
            { ttl: 100 },
        );
        expect(await hasSession(ctx)).toBe(true);
        expect(await getAuth(ctx)).toEqual(expect.objectContaining({ sessionId: auth.sessionId, user: auth.user }));
        vi.mocked(Date.now).mockReturnValue(Date.parse("2026-12-01T00:02:00Z"));
        expect(await hasSession(ctx)).toBe(false);
        expect(session.destroy).toHaveBeenCalledOnce();
        if (session.sessionID) beginSessionWrite(session.sessionID)();
    });
});
