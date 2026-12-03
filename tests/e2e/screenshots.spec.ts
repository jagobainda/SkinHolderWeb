import { expect, test, type Page } from "@playwright/test";
import { storageStatePath, submitLogin, waitForTurnstileToken } from "./support/auth.ts";
import { offlineBaseURL } from "./support/servers.ts";
import { dataPages, filterGroup, sections, showLastItemsPage, viewports, waitForHydration } from "./support/pages.ts";

async function expectDialogSettled(page: Page) {
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect.poll(() => dialog.evaluate(element => element.style.cssText)).toBe("");
}

for (const viewport of viewports) {
    const shot = async (page: Page, name: string) => {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({
            path: `test-results/screenshots/${name}-${viewport.name}.png`,
            fullPage: true,
            animations: "disabled",
        });
    };

    test.describe(`screenshots at ${viewport.name} px`, { tag: "@screenshots" }, () => {
        test.use({ viewport: { width: viewport.width, height: viewport.height } });

        test("public pages", async ({ page }) => {
            await page.goto("/login");
            await waitForTurnstileToken(page);
            await shot(page, "login");

            await submitLogin(page, "e2e-unknown-user", "not-the-right-password");
            await expect(
                page.getByRole("alert").filter({ hasText: "Usuario o contraseña incorrectos." }),
            ).toBeVisible();
            await waitForTurnstileToken(page);
            await shot(page, "login-error");

            await page.goto("/login?status=logged_out");
            await waitForTurnstileToken(page);
            await shot(page, "login-logged-out");

            await page.goto("/login");
            await waitForHydration(page);
            await page.getByRole("button", { name: "Solicitar acceso" }).click();
            await expectDialogSettled(page);
            await shot(page, "login-solicitar-acceso");

            await page.goto("/no-existe");
            await shot(page, "404");

            await page.goto("/500");
            await shot(page, "500");
        });

        test.describe("with data", () => {
            test.use({ storageState: storageStatePath("web-demo") });

            for (const target of dataPages) {
                test(target.name, async ({ page }) => {
                    await page.goto(target.path);
                    await waitForHydration(page);
                    await shot(page, target.name);
                });
            }

            test("states", async ({ page }) => {
                await page.goto(`${offlineBaseURL}/`);
                await shot(page, "error-api-unavailable");

                await page.goto("/no-existe");
                await shot(page, "404-autenticado");

                await page.goto("/");
                await waitForHydration(page);
                await page.route("**/api/stats/summary?*", () => undefined);
                await filterGroup(page, "Mercado").getByText("Steam", { exact: true }).click();
                await shot(page, "resumen-loading");
                await page.unrouteAll({ behavior: "ignoreErrors" });

                await page.goto("/items");
                await waitForHydration(page);
                await page.route("**/api/stats/items?*", route =>
                    route.fulfill({
                        status: 503,
                        contentType: "application/json",
                        json: { code: "api_unavailable", message: "El servicio no está disponible en este momento." },
                    }),
                );
                await filterGroup(page, "Rango").getByText("90 días", { exact: true }).click();
                await expect(page.getByRole("alert").first()).toBeVisible();
                await shot(page, "items-error");
                await page.unrouteAll();

                await page.goto("/items");
                await waitForHydration(page);
                await showLastItemsPage(page);
                await shot(page, "items-ultima-pagina");

                await page.goto("/registros?page=10");
                await waitForHydration(page);
                await shot(page, "registros-ultima-pagina");

                await page.goto("/movimientos?period=1y&limit=10");
                await waitForHydration(page);
                await shot(page, "movimientos-limite-maximo");

                await page.goto("/registros/78?compareTo=70");
                await waitForHydration(page);
                await shot(page, "registro-detalle-comparado");

                await page.goto("/cuenta");
                await waitForHydration(page);
                await page.getByRole("button", { name: "Cerrar sesión en todos los dispositivos" }).click();
                await expectDialogSettled(page);
                await shot(page, "cuenta-dialog-logout-all");
                await page.keyboard.press("Escape");
                await expect(page.getByRole("dialog")).toBeHidden();

                await page.getByRole("button", { name: "Eliminar cuenta" }).click();
                await expectDialogSettled(page);
                await shot(page, "cuenta-dialog-delete");
                await page.keyboard.press("Escape");

                if (viewport.width < 1280) {
                    await page.goto("/");
                    await page.getByRole("button", { name: "Menú", exact: true }).click();
                    await expect(page.getByRole("dialog", { name: "Navegación" })).toBeVisible();
                    await shot(page, "menu-movil");
                }
            });
        });

        test.describe("empty", () => {
            test.use({ storageState: storageStatePath("web-empty") });

            for (const section of sections) {
                test(`${section.name} empty`, async ({ page }) => {
                    await page.goto(section.path);
                    await waitForHydration(page);
                    await shot(page, `${section.name}-vacio`);
                });
            }
        });
    });
}
