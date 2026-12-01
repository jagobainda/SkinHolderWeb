import { expect, test, type Page } from "@playwright/test";
import { storageStatePath } from "./support/auth.ts";
import { collectPageErrors, filterGroup, waitForHydration } from "./support/pages.ts";

test.use({ storageState: storageStatePath("web-demo") });

function option(page: Page, group: string, name: string) {
    return filterGroup(page, group).getByRole("radio", { name, exact: true });
}

async function choose(page: Page, endpoint: string, group: string, name: string) {
    const response = page.waitForResponse(
        candidate => new URL(candidate.url()).pathname === endpoint && candidate.status() === 200,
    );
    await filterGroup(page, group).getByText(name, { exact: true }).click();
    await response;
    await expect(option(page, group, name)).toBeChecked();
}

function searchParams(page: Page) {
    return Object.fromEntries(new URL(page.url()).searchParams);
}

test("keeps market, range and granularity in a shareable URL", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto("/evolucion");
    await waitForHydration(page);

    await choose(page, "/api/stats/evolution", "Mercado", "Steam");
    await choose(page, "/api/stats/evolution", "Rango", "90 días");
    await choose(page, "/api/stats/evolution", "Agrupación", "Semana");
    expect(searchParams(page)).toMatchObject({ market: "steam", range: "90d", granularity: "week" });

    const shared = page.url();
    await page.reload();
    await waitForHydration(page);
    expect(page.url()).toBe(shared);
    await expect(option(page, "Mercado", "Steam")).toBeChecked();
    await expect(option(page, "Rango", "90 días")).toBeChecked();
    await expect(option(page, "Agrupación", "Semana")).toBeChecked();

    const fresh = await page.context().newPage();
    await fresh.goto(shared);
    await waitForHydration(fresh);
    await expect(option(fresh, "Agrupación", "Semana")).toBeChecked();
    await fresh.close();

    expect(errors).toEqual([]);
});

test("keeps the movers period across reloads", async ({ page }) => {
    await page.goto("/movimientos");
    await waitForHydration(page);

    await choose(page, "/api/stats/movers", "Periodo", "30 días");
    expect(searchParams(page)).toMatchObject({ period: "30d" });

    await page.reload();
    await waitForHydration(page);
    await expect(option(page, "Periodo", "30 días")).toBeChecked();
});

test("paginates registros with a stable URL", async ({ page }) => {
    await page.goto("/registros");
    await waitForHydration(page);
    const pagination = page.getByRole("navigation", { name: "Paginación de registros" });
    await expect(pagination).toContainText("Página 1 de 2");

    const response = page.waitForResponse(candidate => new URL(candidate.url()).pathname === "/api/stats/registros");
    await pagination.getByRole("link", { name: "Siguiente" }).click();
    expect((await response).status()).toBe(200);
    await expect(pagination).toContainText("Página 2 de 2");
    expect(searchParams(page)).toMatchObject({ page: "2" });

    await page.reload();
    await waitForHydration(page);
    await expect(page.getByRole("navigation", { name: "Paginación de registros" })).toContainText("Página 2 de 2");
    await expect(page.locator('main a[href="/registros/1"]').first()).toBeVisible();
});
