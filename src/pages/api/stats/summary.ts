import { queryEndpoint } from "../../../lib/api/endpoints";
import { summaryQuerySchema } from "../../../lib/api/queries";
import { getSummary } from "../../../lib/api/server";

export const GET = queryEndpoint(summaryQuerySchema, ["market", "from", "to"], getSummary);
