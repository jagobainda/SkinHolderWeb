import { apiEndpoint } from "../../../lib/api/endpoints";
import { getMe } from "../../../lib/api/server";

export const GET = apiEndpoint(getMe);
