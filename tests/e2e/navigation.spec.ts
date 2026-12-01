import { expect, test } from "@playwright/test";
import { storageStatePath } from "./support/auth.ts";
import { collectPageErrors, sections, waitForHydration } from "./support/pages.ts";
import { offlineBaseURL } from "./support/servers.ts";

test.use({ storageState: storageStatePath("web-demo") });

test("visits every section and both details with one heading and no console errors", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto("/");

    for (const section of sections) {
        await page.getByRole("banner").getByRole("link", { name: section.nav }).click();
        await expect(page).toHaveURL(section.path);
        await waitForHydration(page);
        await expect(page.getByRole("banner").getByRole("link", { name: section.nav })).toHaveAttribute(
            "aria-current",
            "page",
        );
        await expect(page.locator("h1")).toHaveCount(1);
    }

    await page.goto("/items");
    await page.getByRole("link", { name: "AK-47 | Redline (Field-Tested)" }).first().click();
    await expect(page).toHaveURL(/\/items\/1(\?|$)/);
    await waitForHydration(page);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("AK-47 | Redline");

    await page.goto("/registros");
    await page.locator('main a[href="/registros/78"]').first().click();
    await expect(page).toHaveURL(/\/registros\/78(\?|$)/);
    await waitForHydration(page);
    await expect(page.locator("h1")).toHaveCount(1);

    expect(errors).toEqual([]);
});

test("shows the unavailable page with a retry link when the API is down", async ({ page }) => {
    const response = await page.goto(`${offlineBaseURL}/evolucion?market=steam`);
    expect(response?.status()).toBe(503);
    await expect(page.locator("h1")).toHaveText("No se puede conectar con el servidor");
    await expect(page.getByRole("link", { name: "Reintentar" })).toHaveAttribute("href", "/evolucion?market=steam");
});

test("answers unknown routes with the 404 page", async ({ page }) => {
    const response = await page.goto("/no-existe");
    expect(response?.status()).toBe(404);
    await expect(page.locator("h1")).toHaveText("Página no encontrada");
});
