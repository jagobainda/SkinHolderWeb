import { queryEndpoint } from "../../../lib/api/endpoints";
import { marketsQuerySchema } from "../../../lib/api/queries";
import { getMarkets } from "../../../lib/api/server";

export const GET = queryEndpoint(marketsQuerySchema, ["market", "from", "to"], getMarkets);
