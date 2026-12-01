import { z } from "astro/zod";
import { apiEndpoint, passwordSchema, readJsonBody } from "../../../lib/api/endpoints";
import { deleteAccount } from "../../../lib/api/server";
import { copy } from "../../../lib/copy";

const schema = z.object({ currentPassword: passwordSchema }, { error: copy.errors.validation_failed });

export const DELETE = apiEndpoint(async ctx => deleteAccount(ctx, await readJsonBody(ctx.request, schema)));
