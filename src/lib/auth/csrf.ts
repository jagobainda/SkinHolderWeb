const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export function isCsrfSafe(request: Request, url: URL): boolean {
    if (safeMethods.has(request.method)) return true;

    const site = request.headers.get("sec-fetch-site");
    return site === null ? request.headers.get("origin") === url.origin : site === "same-origin";
}
