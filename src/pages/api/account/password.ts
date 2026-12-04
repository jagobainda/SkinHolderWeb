import { z } from "astro/zod";
import { apiEndpoint, passwordSchema, readJsonBody } from "../../../lib/api/endpoints";
import { changePassword } from "../../../lib/api/server";
import { copy } from "../../../lib/copy";

const schema = z
    .object(
        {
            currentPassword: passwordSchema,
            newPassword: z
                .string({ error: copy.errors.invalidNewPassword })
                .min(15, copy.errors.invalidNewPassword)
                .max(128, copy.errors.invalidNewPassword),
            confirmPassword: z.string({ error: copy.errors.passwordsDoNotMatch }),
            turnstileToken: z
                .string({ error: copy.errors.turnstile_failed })
                .max(2048, copy.errors.turnstile_failed)
                .optional(),
        },
        { error: copy.errors.validation_failed },
    )
    .superRefine((body, ctx) => {
        if (body.newPassword !== body.confirmPassword) {
            ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: copy.errors.passwordsDoNotMatch });
        }
        if (body.currentPassword === body.newPassword) {
            ctx.addIssue({ code: "custom", path: ["newPassword"], message: copy.errors.samePassword });
        }
    });

export const PUT = apiEndpoint(async ctx => changePassword(ctx, await readJsonBody(ctx.request, schema)));
