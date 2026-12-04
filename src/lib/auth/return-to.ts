const siteOrigin = "https://return-to.invalid";
const controlsOrBackslash = /[\\\u0000-\u001f\u007f]/;

function isLocalPath(value: string) {
    return value.startsWith("/") && !value.includes("//") && !controlsOrBackslash.test(value);
}

export function sanitizeReturnTo(value: unknown): string {
    if (typeof value !== "string" || !isLocalPath(value) || value.includes(" ")) return "/";

    try {
        if (!isLocalPath(decodeURIComponent(value))) return "/";
        const url = new URL(value, siteOrigin);
        const normalized = url.pathname + url.search + url.hash;
        return url.origin === siteOrigin && isLocalPath(normalized) ? normalized : "/";
    } catch {
        return "/";
    }
}

export function loginHref(returnTo: unknown): string {
    return "/login?" + new URLSearchParams({ returnTo: sanitizeReturnTo(returnTo) });
}
