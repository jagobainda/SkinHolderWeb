import { toSearchParams, type Query } from "../api/queries";
import type { ApiErrorBody } from "../api/errors";
import { loginHref } from "../auth/return-to";
import { copy } from "../copy";

export class ClientApiError extends Error {
    readonly code: string;
    readonly retryAfterSeconds?: number;
    readonly fieldErrors?: Record<string, string>;

    constructor(
        readonly status: number,
        body: ApiErrorBody,
    ) {
        super(body.message);
        this.name = "ClientApiError";
        this.code = body.code;
        this.retryAfterSeconds = body.retryAfterSeconds;
        this.fieldErrors = body.fieldErrors;
    }
}

type FetchApiOptions = {
    method?: string;
    query?: Query;
    body?: unknown;
    signal?: AbortSignal;
};

export async function fetchApi<T>(path: string, options: FetchApiOptions = {}): Promise<T> {
    const { method = "GET", query, body, signal } = options;
    if (!path.startsWith("/api/")) {
        throw new ClientApiError(400, { code: "request_failed", message: copy.errors.request_failed });
    }
    const origin = "https://api-path.invalid";
    const url = new URL(path, origin);
    if (!url.pathname.startsWith("/api/") || url.origin !== origin) {
        throw new ClientApiError(400, { code: "request_failed", message: copy.errors.request_failed });
    }
    if (query) toSearchParams(query).forEach((value, key) => url.searchParams.set(key, value));

    const headers = new Headers({ Accept: "application/json" });
    if (body !== undefined) headers.set("Content-Type", "application/json");

    let response: Response;
    try {
        response = await fetch(url.pathname + url.search, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
            signal,
            credentials: "same-origin",
            redirect: "error",
        });
    } catch (error) {
        if (signal?.aborted) throw error;
        throw new ClientApiError(503, { code: "api_unavailable", message: copy.errors.api_unavailable });
    }

    if (response.status === 204) return undefined as T;
    const data = await response.json().catch(() => undefined);
    if (response.ok && data !== undefined) return data as T;

    if (response.status === 401 && data?.code === "session_expired" && typeof window !== "undefined") {
        window.location.assign(loginHref(window.location.pathname + window.location.search));
    }
    const fallback =
        response.status >= 500
            ? { code: "api_unavailable", message: copy.errors.api_unavailable }
            : { code: "request_failed", message: copy.errors.request_failed };
    const error =
        typeof data?.code === "string" && typeof data.message === "string" ? (data as ApiErrorBody) : fallback;
    throw new ClientApiError(response.status, error);
}
