import type { z } from "astro/zod";
import { copy } from "../copy";

const apiCodes = [
    "invalid_credentials",
    "locked_out",
    "rate_limited",
    "turnstile_required",
    "turnstile_failed",
    "turnstile_unavailable",
    "invalid_current_password",
    "validation_failed",
    "session_not_found",
    "invalid_refresh_token",
] as const;

export type UpstreamErrorCode = (typeof apiCodes)[number];
export type ApiErrorCode =
    | UpstreamErrorCode
    | "session_expired"
    | "not_found"
    | "api_unavailable"
    | "invalid_client_ip"
    | "csrf_forbidden"
    | "request_failed";

export type ApiErrorBody = {
    code: string;
    message: string;
    retryAfterSeconds?: number;
    fieldErrors?: Record<string, string>;
};

type ErrorOptions = { retryAfterSeconds?: number; errors?: Record<string, string[]> };

export class ApiError extends Error {
    readonly retryAfterSeconds?: number;
    readonly errors?: Record<string, string[]>;

    constructor(
        readonly status: number,
        readonly code: ApiErrorCode,
        options: ErrorOptions = {},
    ) {
        const retryable = code === "locked_out" || code === "rate_limited";
        const seconds = options.retryAfterSeconds;
        const wait =
            seconds && seconds > 0 ? copy.errors.retryAfterMinutes(Math.ceil(seconds / 60)) : copy.errors.tryLater;
        super(retryable ? copy.errors[code] + " " + wait : copy.errors[code]);
        this.name = "ApiError";
        this.retryAfterSeconds = options.retryAfterSeconds;
        this.errors = options.errors;
    }
}

export function isApiUnavailableError(error: unknown): error is ApiError {
    return error instanceof ApiError && error.code === "api_unavailable";
}

export function isSessionExpiredError(error: unknown): error is ApiError {
    return error instanceof ApiError && error.code === "session_expired";
}

function retryAfterSeconds(value: string | null): number | undefined {
    if (!value) return undefined;
    if (/^\d+$/.test(value)) {
        const seconds = Number(value);
        return Number.isSafeInteger(seconds) ? seconds : undefined;
    }

    const date = Date.parse(value);
    return Number.isFinite(date) ? Math.max(0, Math.ceil((date - Date.now()) / 1000)) : undefined;
}

const fieldMessages = new Map([
    ["username", copy.errors.invalidUsername],
    ["password", copy.errors.invalidPassword],
    ["currentPassword", copy.errors.invalidPassword],
    ["newPassword", copy.errors.samePassword],
    ["turnstileToken", copy.errors.turnstile_required],
    ["market", copy.errors.invalidOption],
    ["period", copy.errors.invalidOption],
    ["granularity", copy.errors.invalidOption],
    ["from", copy.errors.invalidDates],
    ["to", copy.errors.invalidDates],
    ["registroId", copy.errors.invalidNumber],
    ["compareTo", copy.errors.invalidNumber],
    ["page", copy.errors.invalidNumber],
    ["pageSize", copy.errors.invalidNumber],
    ["itemId", copy.errors.invalidNumber],
    ["limit", copy.errors.invalidNumber],
]);

function localizedFields(value: unknown): Record<string, string[]> | undefined {
    if (!isObject(value)) return undefined;

    const fields = Object.keys(value).flatMap(key => {
        const field = key.charAt(0).toLowerCase() + key.slice(1);
        const message = fieldMessages.get(field);
        return message ? [[field, [message]]] : [];
    });
    return Object.fromEntries(fields);
}

function isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUpstreamCode(value: unknown): value is UpstreamErrorCode {
    return apiCodes.some(code => code === value);
}

function fallbackCode(status: number): ApiErrorCode {
    switch (status) {
        case 400:
            return "validation_failed";
        case 401:
            return "session_expired";
        case 404:
            return "not_found";
        case 429:
            return "rate_limited";
        default:
            return status >= 500 ? "api_unavailable" : "request_failed";
    }
}

export async function readApiError(response: Response): Promise<ApiError> {
    const body: unknown = await response.json().catch(() => undefined);
    const code = isObject(body) && isUpstreamCode(body.code) ? body.code : fallbackCode(response.status);

    return new ApiError(code === "api_unavailable" ? 503 : response.status, code, {
        retryAfterSeconds: retryAfterSeconds(response.headers.get("retry-after")),
        errors: code === "validation_failed" && isObject(body) ? localizedFields(body.errors) : undefined,
    });
}

export function validationError(issues: z.core.$ZodIssue[]): ApiError {
    const fields = new Map<string, string[]>();
    for (const { path, message } of issues) {
        const field = path[0];
        if (typeof field === "string" && !fields.has(field)) fields.set(field, [message]);
    }
    return new ApiError(400, "validation_failed", { errors: Object.fromEntries(fields) });
}

export function apiErrorResponse(error: ApiError): Response {
    const body: ApiErrorBody = { code: error.code, message: error.message, retryAfterSeconds: error.retryAfterSeconds };
    if (error.errors && Object.keys(error.errors).length > 0) {
        body.fieldErrors = Object.fromEntries(
            Object.entries(error.errors).map(([field, [message]]) => [field, message]),
        );
    }

    const headers = new Headers();
    if (error.retryAfterSeconds !== undefined) headers.set("Retry-After", String(error.retryAfterSeconds));
    return Response.json(body, { status: error.status, headers });
}
