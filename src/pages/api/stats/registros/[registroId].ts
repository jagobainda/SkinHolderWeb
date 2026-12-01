import { queryEndpoint } from "../../../../lib/api/endpoints";
import { registroDetailQuerySchema } from "../../../../lib/api/queries";
import { getRegistroDetail } from "../../../../lib/api/server";

export const GET = queryEndpoint(registroDetailQuerySchema, ["market"], getRegistroDetail, ["registroId"]);
