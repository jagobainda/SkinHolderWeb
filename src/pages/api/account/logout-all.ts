import { apiEndpoint } from "../../../lib/api/endpoints";
import { logoutAll } from "../../../lib/api/server";

export const POST = apiEndpoint(logoutAll);
