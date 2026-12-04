import { z } from "astro/zod";
import { apiEndpoint } from "../../../../lib/api/endpoints";
import { revokeSession } from "../../../../lib/api/server";
import { copy } from "../../../../lib/copy";

const idSchema = z.object({ sessionId: z.guid({ error: copy.errors.invalidSessionId }) });

export const DELETE = apiEndpoint(ctx => revokeSession(ctx, idSchema.parse(ctx.params).sessionId));
