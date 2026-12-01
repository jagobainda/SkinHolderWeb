import { z } from "astro/zod";
import { apiEndpoint } from "../../../../lib/api/endpoints";
import { revokeSession } from "../../../../lib/api/server";
import { errors as copy } from "../../../../lib/copy/errors";

const idSchema = z.object({ sessionId: z.guid({ error: copy.invalidSessionId }) });

export const DELETE = apiEndpoint(ctx => revokeSession(ctx, idSchema.parse(ctx.params).sessionId));
