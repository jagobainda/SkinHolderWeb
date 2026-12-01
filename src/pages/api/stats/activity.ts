import { queryEndpoint } from "../../../lib/api/endpoints";
import { activityQuerySchema } from "../../../lib/api/queries";
import { getActivity } from "../../../lib/api/server";

export const GET = queryEndpoint(activityQuerySchema, ["from", "to"], getActivity);
