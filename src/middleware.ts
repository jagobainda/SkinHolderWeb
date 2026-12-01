import { defineMiddleware } from "astro:middleware";
import { prepareAuth } from "./lib/api/client";
import { ApiError, apiErrorResponse, isApiUnavailableError, isSessionExpiredError } from "./lib/api/errors";
import type { AuthUserDto } from "./lib/api/types";
import { isCsrfSafe } from "./lib/auth/csrf";
import { loginHref, sanitizeReturnTo } from "./lib/auth/return-to";
import { copy } from "./lib/copy";

declare global {
    namespace App {
        interface Locals {
            user?: AuthUserDto;
            error?: unknown;
            retryHref?: string;
        }
    }
}

const securityHeaders = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "X-Frame-Options": "DENY",
    "Cross-Origin-Opener-Policy": "same-origin",
    "X-Robots-Tag": "noindex, nofollow",
    "Cache-Control": "private, no-store",
};

const emptyCsp = "default-src 'none'; frame-ancestors 'none'";
const devPageCsp = "base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'";
const publicPaths = new Set(["/login", "/auth/login", "/auth/logout", "/favicon.ico", "/robots.txt"]);
const publicPrefixes = ["/_astro/", "/imgs/"];

function secureResponse(response: Response): Response {
    const headers = new Headers(response.headers);

    for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
    const type = headers.get("Content-Type");
    if (type?.includes("application/json")) {
        headers.set("Content-Security-Policy", emptyCsp);
    } else if (!headers.has("Content-Security-Policy")) {
        headers.set(
            "Content-Security-Policy",
            import.meta.env.DEV && type?.startsWith("text/html") ? devPageCsp : emptyCsp,
        );
    }

    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}

function plainError(message: string, status: number) {
    return new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export const onRequest = defineMiddleware(async (ctx, next) => {
    if (ctx.isPrerendered) return next();

    const pathname = ctx.url.pathname.replace(/\/$/, "") || "/";
    const isApi = pathname === "/api" || pathname.startsWith("/api/");
    const isAuth = pathname.startsWith("/auth/");
    const isJson = isApi || isAuth;
    const isNotFound = ctx.routePattern.replace(/\/$/, "") === "/404";
    const isErrorPage = ctx.routePattern.replace(/\/$/, "") === "/500";
    const isPublic = publicPaths.has(pathname) || publicPrefixes.some(prefix => pathname.startsWith(prefix));
    const requireLogin = () =>
        isApi
            ? apiErrorResponse(new ApiError(401, "session_expired"))
            : ctx.redirect(loginHref(ctx.url.pathname + ctx.url.search), 302);

    if (!isCsrfSafe(ctx.request, ctx.url)) {
        return secureResponse(apiErrorResponse(new ApiError(403, "csrf_forbidden")));
    }

    if (isJson && isNotFound) return secureResponse(apiErrorResponse(new ApiError(404, "not_found")));

    try {
        if (!isPublic && !isNotFound && !isErrorPage) {
            const auth = await prepareAuth(ctx);
            if (!auth) return secureResponse(requireLogin());
            ctx.locals.user = auth.user;
        }

        return secureResponse(await next());
    } catch (error) {
        if (isSessionExpiredError(error)) return secureResponse(requireLogin());
        if (isJson) {
            return secureResponse(
                apiErrorResponse(error instanceof ApiError ? error : new ApiError(500, "request_failed")),
            );
        }

        const status = isApiUnavailableError(error) ? 503 : error instanceof ApiError ? error.status : 500;
        const message = error instanceof ApiError ? error.message : copy.errors.request_failed;
        let response = plainError(message, status);
        if (status >= 500 && !isErrorPage) {
            ctx.locals.error = error;
            ctx.locals.retryHref = sanitizeReturnTo(ctx.url.pathname + ctx.url.search);
            const rendered = await next("/500").catch(() => undefined);
            if (rendered && rendered.status !== 404 && rendered.body) {
                response = new Response(rendered.body, { status, headers: rendered.headers });
            }
        }

        const retryAfter = error instanceof ApiError ? error.retryAfterSeconds : undefined;
        if (retryAfter !== undefined) response.headers.set("Retry-After", String(retryAfter));
        return secureResponse(response);
    }
});
