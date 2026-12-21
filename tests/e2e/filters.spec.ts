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

test("keeps market and range in a shareable URL", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto("/");
    await waitForHydration(page);
    await expect(page.getByRole("region", { name: "Filtros" }).getByRole("group")).toHaveText([/^Mercado/, /^Rango/]);

    await choose(page, "/api/stats/summary", "Mercado", "Steam");
    await choose(page, "/api/stats/summary", "Rango", "90 días");
    expect(searchParams(page)).toEqual({ market: "steam", range: "90d" });

    await choose(page, "/api/stats/summary", "Mercado", "Buff");
    expect(searchParams(page)).toEqual({ market: "buff", range: "90d" });
    await page.reload();
    await waitForHydration(page);
    await expect(option(page, "Mercado", "Buff")).toBeChecked();

    await choose(page, "/api/stats/summary", "Mercado", "Steam");
    expect(searchParams(page)).toEqual({ market: "steam", range: "90d" });

    const shared = page.url();
    await page.reload();
    await waitForHydration(page);
    expect(page.url()).toBe(shared);
    await expect(option(page, "Mercado", "Steam")).toBeChecked();
    await expect(option(page, "Rango", "90 días")).toBeChecked();

    const fresh = await page.context().newPage();
    await fresh.goto(shared);
    await waitForHydration(fresh);
    await expect(option(fresh, "Rango", "90 días")).toBeChecked();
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

test("paginates registros with a fixed page size and a stable URL", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/registros?pageSize=50");
    await waitForHydration(page);
    await expect(page.getByLabel("Registros por página")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Ver detalle" })).toHaveCount(8);
    const pagination = page.getByRole("navigation", { name: "Paginación de registros" });
    await expect(pagination).toContainText("Página 1 de 10");

    const response = page.waitForResponse(candidate => new URL(candidate.url()).pathname === "/api/stats/registros");
    await pagination.getByRole("link", { name: "Siguiente" }).click();
    const request = new URL((await response).url());
    expect(request.searchParams.get("pageSize")).toBe("8");
    await expect(pagination).toContainText("Página 2 de 10");
    expect(searchParams(page)).toMatchObject({ page: "2" });
    await expect(page.getByRole("link", { name: "Ver detalle" })).toHaveCount(8);

    await page.reload();
    await waitForHydration(page);
    await expect(page.getByRole("navigation", { name: "Paginación de registros" })).toContainText("Página 2 de 10");

    await page.goto("/registros?page=10");
    await waitForHydration(page);
    await expect(page.getByRole("navigation", { name: "Paginación de registros" })).toContainText("Página 10 de 10");
    await expect(page.getByRole("link", { name: "Ver detalle" })).toHaveCount(6);
    await expect(page.locator('main a[href="/registros/1"]').first()).toBeVisible();
});
