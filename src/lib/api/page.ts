import type { APIContext } from "astro";
import { z } from "astro/zod";
import { loginHref } from "../auth/return-to";
import { ApiError, isSessionExpiredError } from "./errors";

export type PageDataResult<T> = { ok: true; data: T } | { ok: false; response: Response };
type Loader<T> = () => Promise<T> | T;
type Loaders<T> = { [K in keyof T]: Loader<T[K]> };

export function loadPageData<T>(ctx: APIContext, loader: Loader<T>): Promise<PageDataResult<Awaited<T>>>;
export function loadPageData<T extends object>(ctx: APIContext, loader: Loaders<T>): Promise<PageDataResult<T>>;
export async function loadPageData(
    ctx: APIContext,
    loader: Loader<unknown> | Record<string, Loader<unknown>>,
): Promise<PageDataResult<unknown>> {
    try {
        if (typeof loader === "function") return { ok: true, data: await loader() };

        const entries = await Promise.all(Object.entries(loader).map(async ([key, load]) => [key, await load()]));
        return { ok: true, data: Object.fromEntries(entries) };
    } catch (error) {
        if (isSessionExpiredError(error)) {
            return { ok: false, response: ctx.redirect(loginHref(ctx.url.pathname + ctx.url.search), 302) };
        }
        if (error instanceof ApiError && error.status === 404) {
            return { ok: false, response: new Response(null, { status: 404 }) };
        }
        if (error instanceof z.ZodError) {
            return { ok: false, response: new Response(null, { status: 400 }) };
        }
        throw error;
    }
}
