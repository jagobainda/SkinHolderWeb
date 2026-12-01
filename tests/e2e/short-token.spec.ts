import { expect, test } from "@playwright/test";
import { login } from "./support/auth.ts";
import { filterGroup, waitForHydration } from "./support/pages.ts";

const endpoints = [
    "/api/stats/summary",
    "/api/stats/evolution",
    "/api/stats/markets",
    "/api/stats/items",
    "/api/stats/movers",
    "/api/stats/composition",
    "/api/stats/activity",
    "/api/stats/registros",
    "/api/account/me",
    "/api/account/sessions",
];

test("refreshes an expired access token without signing out", { tag: "@short-token" }, async ({ page }) => {
    test.setTimeout(240_000);
    await login(page, "web-demo");
    await page.goto("/evolucion");
    await waitForHydration(page);

    await page.waitForTimeout(65_000);
    const statuses = await page.evaluate(
        paths => Promise.all(paths.map(path => fetch(path).then(response => response.status))),
        endpoints,
    );
    expect(statuses).toEqual(endpoints.map(() => 200));

    await page.reload();
    await expect(page).toHaveURL(/\/evolucion$/);
    await waitForHydration(page);
    const response = page.waitForResponse(candidate => new URL(candidate.url()).pathname === "/api/stats/evolution");
    await filterGroup(page, "Mercado").getByText("Steam", { exact: true }).click();
    expect((await response).status()).toBe(200);

    await page.waitForTimeout(65_000);
    await page.goto("/cuenta");
    await expect(page).toHaveURL(/\/cuenta$/);
    await expect(page.getByRole("row").filter({ hasText: "Esta sesión" })).toHaveCount(1);
});
