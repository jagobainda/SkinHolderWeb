import { apiEndpoint } from "../../../../lib/api/endpoints";
import { getSessions } from "../../../../lib/api/server";

export const GET = apiEndpoint(getSessions);
