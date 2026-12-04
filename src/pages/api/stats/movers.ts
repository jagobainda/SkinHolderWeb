import { queryEndpoint } from "../../../lib/api/endpoints";
import { moversQuerySchema } from "../../../lib/api/queries";
import { getMovers } from "../../../lib/api/server";

export const GET = queryEndpoint(moversQuerySchema, ["market", "period", "limit"], getMovers);
