import { apiEndpoint } from "../../../lib/api/endpoints";
import { getUserSettings } from "../../../lib/api/server";

export const GET = apiEndpoint(getUserSettings);
