import type { APIContext, APIRoute } from "astro";
import { z } from "astro/zod";
import { copy } from "../copy";
import { MAX_REQUEST_BODY_BYTES } from "../request-limits";
import { ApiError, apiErrorResponse, validationError } from "./errors";
import type { Query } from "./queries";

type EndpointResult = Response | object | undefined | void;

export function apiEndpoint(handler: (ctx: APIContext) => Promise<EndpointResult>): APIRoute {
    return async ctx => {
        try {
            const result = await handler(ctx);
            if (result instanceof Response) return result;
            return result === undefined ? new Response(null, { status: 204 }) : Response.json(result);
        } catch (error) {
            if (error instanceof ApiError) return apiErrorResponse(error);
            if (error instanceof z.ZodError) return apiErrorResponse(validationError(error.issues));
            throw error;
        }
    };
}

export function queryEndpoint<Q extends Query>(
    schema: z.ZodType<Q>,
    keys: readonly (keyof Q & string)[],
    get: (ctx: APIContext, query: Q) => Promise<object>,
    routeKeys: readonly (keyof Q & string)[] = [],
): APIRoute {
    return apiEndpoint(ctx => {
        const query: Query = Object.fromEntries(
            keys.map(key => {
                const values = ctx.url.searchParams.getAll(key);
                if (values.length > 1) {
                    throw new ApiError(400, "validation_failed", {
                        errors: { [key]: [copy.errors.repeatedParameter] },
                    });
                }
                return [key, values[0]];
            }),
        );

        for (const key of routeKeys) query[key] = ctx.params[key];
        return get(ctx, schema.parse(query));
    });
}

async function readLimitedJson(request: Request): Promise<unknown> {
    if (Number(request.headers.get("content-length")) > MAX_REQUEST_BODY_BYTES) return undefined;
    const reader = request.body?.getReader();
    if (!reader) return undefined;
    const decoder = new TextDecoder();
    let size = 0;
    let text = "";
    try {
        for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
            size += chunk.value.byteLength;
            if (size > MAX_REQUEST_BODY_BYTES) {
                await reader.cancel();
                return undefined;
            }
            text += decoder.decode(chunk.value, { stream: true });
        }
        return JSON.parse(text + decoder.decode());
    } catch {
        return undefined;
    }
}

export async function readJsonBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S>> {
    const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
    if (contentType !== "application/json") throw new ApiError(400, "validation_failed");

    const result = schema.safeParse(await readLimitedJson(request));
    if (!result.success) throw validationError(result.error.issues);
    return result.data;
}

export const passwordSchema = z
    .string({ error: copy.errors.invalidPassword })
    .min(1, copy.errors.invalidPassword)
    .max(128, copy.errors.invalidPassword);
