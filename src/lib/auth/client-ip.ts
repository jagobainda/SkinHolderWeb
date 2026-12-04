import type { APIContext } from "astro";
import { TRUSTED_IP_HEADER } from "astro:env/server";
import { isIP } from "node:net";
import { ApiError } from "../api/errors";

export function resolveClientIp(
    context: Pick<APIContext, "request" | "clientAddress">,
    trustedIpHeader: string | undefined = TRUSTED_IP_HEADER,
    production: boolean = import.meta.env.PROD,
): string {
    if (!trustedIpHeader && production) {
        console.error("TRUSTED_IP_HEADER is not set; refusing to call the API without a trusted client IP.");
        throw new ApiError(500, "request_failed");
    }

    let candidate: string | null;
    try {
        candidate = trustedIpHeader ? context.request.headers.get(trustedIpHeader) : context.clientAddress;
    } catch {
        throw new ApiError(400, "invalid_client_ip");
    }

    if (!candidate || !isIP(candidate)) throw new ApiError(400, "invalid_client_ip");
    return candidate;
}
