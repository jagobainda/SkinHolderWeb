import { z } from "astro/zod";
import { apiEndpoint, passwordSchema, readJsonBody } from "../../../lib/api/endpoints";
import { changePassword } from "../../../lib/api/server";
import { errors as copy } from "../../../lib/copy/errors";

const schema = z
    .object(
        {
            currentPassword: passwordSchema,
            newPassword: z
                .string({ error: copy.invalidNewPassword })
                .min(15, copy.invalidNewPassword)
                .max(128, copy.invalidNewPassword),
            confirmPassword: z.string({ error: copy.passwordsDoNotMatch }),
        },
        { error: copy.validation_failed },
    )
    .superRefine((body, ctx) => {
        if (body.newPassword !== body.confirmPassword) {
            ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: copy.passwordsDoNotMatch });
        }
        if (body.currentPassword === body.newPassword) {
            ctx.addIssue({ code: "custom", path: ["newPassword"], message: copy.samePassword });
        }
    });

export const PUT = apiEndpoint(async ctx => changePassword(ctx, await readJsonBody(ctx.request, schema)));
