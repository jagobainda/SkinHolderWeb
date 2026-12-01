import type { APIContext } from "astro";
import { TRUSTED_IP_HEADER } from "astro:env/server";
import { isIP } from "node:net";
import { ApiError } from "../api/errors";

export function resolveClientIp(
    context: Pick<APIContext, "request" | "clientAddress">,
    trustedIpHeader: string | undefined = TRUSTED_IP_HEADER,
): string {
    let candidate: string | null;
    try {
        candidate = trustedIpHeader ? context.request.headers.get(trustedIpHeader) : context.clientAddress;
    } catch {
        throw new ApiError(400, "invalid_client_ip");
    }

    if (!candidate || !isIP(candidate)) throw new ApiError(400, "invalid_client_ip");
    return candidate;
}
