import { queryEndpoint } from "../../../lib/api/endpoints";
import { compositionQuerySchema } from "../../../lib/api/queries";
import { getComposition } from "../../../lib/api/server";

export const GET = queryEndpoint(compositionQuerySchema, ["market", "from", "to"], getComposition);
