import { queryEndpoint } from "../../../../lib/api/endpoints";
import { registrosQuerySchema } from "../../../../lib/api/queries";
import { getRegistros } from "../../../../lib/api/server";

export const GET = queryEndpoint(registrosQuerySchema, ["market", "from", "to", "page", "pageSize"], getRegistros);
