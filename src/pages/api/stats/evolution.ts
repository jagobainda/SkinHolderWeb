import { queryEndpoint } from "../../../lib/api/endpoints";
import { evolutionQuerySchema } from "../../../lib/api/queries";
import { getEvolution } from "../../../lib/api/server";

export const GET = queryEndpoint(evolutionQuerySchema, ["market", "from", "to", "granularity"], getEvolution);
