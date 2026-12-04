import { queryEndpoint } from "../../../../../lib/api/endpoints";
import { itemHistoryQuerySchema } from "../../../../../lib/api/queries";
import { getItemHistory } from "../../../../../lib/api/server";

export const GET = queryEndpoint(itemHistoryQuerySchema, ["market", "from", "to"], getItemHistory, ["itemId"]);
