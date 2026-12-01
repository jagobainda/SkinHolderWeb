import { z } from "astro/zod";
import { apiEndpoint, passwordSchema, readJsonBody } from "../../../lib/api/endpoints";
import { deleteAccount } from "../../../lib/api/server";
import { errors as copy } from "../../../lib/copy/errors";

const schema = z.object({ currentPassword: passwordSchema }, { error: copy.validation_failed });

export const DELETE = apiEndpoint(async ctx => deleteAccount(ctx, await readJsonBody(ctx.request, schema)));
