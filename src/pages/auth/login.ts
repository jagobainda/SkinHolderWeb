import { z } from "astro/zod";
import { login } from "../../lib/api/client";
import { apiEndpoint, passwordSchema, readJsonBody } from "../../lib/api/endpoints";
import { ApiError } from "../../lib/api/errors";
import { deriveDeviceName } from "../../lib/auth/device-name";
import { sanitizeReturnTo } from "../../lib/auth/return-to";
import { saveTokens } from "../../lib/auth/session";
import { errors as copy } from "../../lib/copy/errors";

const credentialsSchema = z.object(
    {
        username: z
            .string({ error: copy.invalidUsername })
            .trim()
            .min(1, copy.invalidUsername)
            .max(30, copy.invalidUsername),
        password: passwordSchema,
        turnstileToken: z.string({ error: copy.turnstile_required }).optional(),
        returnTo: z.unknown().optional(),
    },
    { error: copy.validation_failed },
);

export const POST = apiEndpoint(async ctx => {
    const { username, password, turnstileToken, returnTo } = await readJsonBody(ctx.request, credentialsSchema);
    if (!turnstileToken?.trim()) throw new ApiError(400, "turnstile_required");
    if (turnstileToken.length > 2048) throw new ApiError(400, "turnstile_failed");
    if (!ctx.session) throw new ApiError(503, "api_unavailable");

    const tokens = await login(ctx, {
        username,
        password,
        turnstileToken,
        deviceName: deriveDeviceName(ctx.request.headers.get("user-agent")),
    });
    await ctx.session.regenerate();
    saveTokens(ctx, tokens);
    return { redirectTo: sanitizeReturnTo(returnTo) };
});
