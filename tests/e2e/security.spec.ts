import { expect, test, type Page } from "@playwright/test";
import { storageStatePath, waitForTurnstileToken } from "./support/auth.ts";
import { offlineBaseURL } from "./support/servers.ts";
import { filterGroup, waitForHydration } from "./support/pages.ts";

declare global {
    interface Window {
        reportCspViolation?: (violation: string) => void;
    }
}

const foreignOrigin = { Origin: "https://attacker.example", "Sec-Fetch-Site": "cross-site" };

async function recordCspViolations(page: Page) {
    const violations: string[] = [];
    await page.exposeFunction("reportCspViolation", (violation: string) => violations.push(violation));
    await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", event => {
            window.reportCspViolation?.(`${event.effectiveDirective} ${event.blockedURI}`);
        });
    });
    return violations;
}

function expectSecurityHeaders(headers: Record<string, string>) {
    expect(headers).toMatchObject({
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
        "x-frame-options": "DENY",
        "cross-origin-opener-policy": "same-origin",
        "x-robots-tag": "noindex, nofollow",
        "cache-control": "private, no-store",
    });
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["content-security-policy"]).not.toContain("'unsafe-inline'");
}

test("serves the login page with security headers and no CSP violations", async ({ page }) => {
    const violations = await recordCspViolations(page);
    const response = await page.goto("/login");

    const headers = response!.headers();
    expectSecurityHeaders(headers);
    expect(headers["content-security-policy"]).toContain("frame-src https://challenges.cloudflare.com");
    await waitForTurnstileToken(page);
    expect(violations).toEqual([]);
});

test.describe("signed in", () => {
    test.use({ storageState: storageStatePath("web-demo") });

    test("serves a data page with security headers and no CSP violations", async ({ page }) => {
        const violations = await recordCspViolations(page);
        const response = await page.goto("/evolucion");

        const headers = response!.headers();
        expectSecurityHeaders(headers);
        expect(headers["content-security-policy"]).not.toContain("challenges.cloudflare.com");
        await waitForHydration(page);
        await filterGroup(page, "Mercado").getByText("Steam", { exact: true }).click();
        await expect(page).toHaveURL(/market=steam/);
        expect(violations).toEqual([]);
    });

    test("rejects cross-origin state changes and keeps the session", async ({ page }) => {
        const logout = await page.request.post("/auth/logout", { headers: foreignOrigin, form: {} });
        expect(logout.status()).toBe(403);

        const logoutAll = await page.request.post("/api/account/logout-all", { headers: foreignOrigin, data: {} });
        expect(logoutAll.status()).toBe(403);

        const missingFetchMetadata = await page.request.post("/api/account/logout-all", {
            headers: { Origin: "https://attacker.example" },
            data: {},
        });
        expect(missingFetchMetadata.status()).toBe(403);

        const sameSiteForm = await page.request.post("/auth/logout", {
            headers: { Origin: offlineBaseURL, "Sec-Fetch-Site": "same-site" },
            form: {},
        });
        expect(sameSiteForm.status()).toBe(403);

        await page.goto("/");
        await expect(page).toHaveURL(/\/$/);
        await expect(page.getByRole("heading", { level: 1, name: "Resumen de cartera" })).toBeVisible();
    });
});
