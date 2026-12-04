import { queryEndpoint } from "../../../lib/api/endpoints";
import { attributionQuerySchema } from "../../../lib/api/queries";
import { getAttribution } from "../../../lib/api/server";

export const GET = queryEndpoint(attributionQuerySchema, ["market", "registroId", "compareTo"], getAttribution);
