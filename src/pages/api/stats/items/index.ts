import { queryEndpoint } from "../../../../lib/api/endpoints";
import { itemsQuerySchema } from "../../../../lib/api/queries";
import { getAllItems } from "../../../../lib/api/server";

export const GET = queryEndpoint(itemsQuerySchema, ["market", "from", "to"], getAllItems);
