import type { APIContext } from "astro";

export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

export function allowTurnstile(csp: APIContext["csp"]) {
    csp?.insertScriptResource(TURNSTILE_ORIGIN);
    csp?.insertDirective(`frame-src ${TURNSTILE_ORIGIN}`);
    csp?.insertDirective(`connect-src 'self' ${TURNSTILE_ORIGIN}`);
}
