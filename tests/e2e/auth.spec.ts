import { expect, test } from "@playwright/test";
import { passwords } from "./fixtures/users.ts";
import { login, storageStatePath, submitLogin } from "./support/auth.ts";

test.describe("signed out", () => {
    test("signs in and returns to the requested page", async ({ page }) => {
        await page.goto("/evolucion?market=steam&range=90d");
        await expect(page).toHaveURL(/\/login\?returnTo=%2Fevolucion%3Fmarket%3Dsteam%26range%3D90d$/);

        await submitLogin(page, "web-demo", passwords["web-demo"]);

        await expect(page).toHaveURL(/\/evolucion\?market=steam&range=90d$/);
        await expect(page.getByRole("heading", { level: 1, name: "Evolución de cartera" })).toBeVisible();

        const cookie = (await page.context().cookies()).find(candidate => candidate.name === "__Host-sh_session");
        expect(cookie).toMatchObject({ domain: "127.0.0.1", path: "/", httpOnly: true, secure: true, sameSite: "Lax" });
        expect(cookie!.expires - Date.now() / 1000).toBeGreaterThan(7 * 24 * 60 * 60 - 300);
    });

    test("shows an error for wrong credentials", async ({ page }) => {
        await page.goto("/login");
        await submitLogin(page, "web-demo", "not-the-right-password");

        const alert = page.getByRole("alert").filter({ hasText: "Usuario o contraseña incorrectos." });
        await expect(alert).toBeVisible();
        await expect(alert).toBeFocused();
        await expect(page).toHaveURL(/\/login$/);
        await expect(page.getByLabel("Usuario")).toHaveValue("web-demo");
    });

    test("signs out from the navigation", async ({ page }) => {
        await login(page, "web-demo");
        await page.getByRole("banner").getByRole("button", { name: "Cerrar sesión" }).click();

        await expect(page).toHaveURL(/\/login\?status=logged_out$/);
        await expect(page.getByRole("status")).toContainText("Has cerrado sesión correctamente.");
        expect((await page.context().cookies()).some(cookie => cookie.name === "__Host-sh_session")).toBe(false);

        await page.goto("/");
        await expect(page).toHaveURL(/\/login\?returnTo=%2F$/);
    });
});

test.describe("signed in", () => {
    test.use({ storageState: storageStatePath("web-demo") });

    test("redirects the login page to the summary", async ({ page }) => {
        await page.goto("/login");
        await expect(page).toHaveURL(/\/$/);
        await expect(page.getByRole("heading", { level: 1, name: "Resumen de cartera" })).toBeVisible();
    });
});
