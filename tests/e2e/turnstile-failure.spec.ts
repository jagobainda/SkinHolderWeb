import { expect, test, type Page } from "@playwright/test";
import { passwords } from "./fixtures/users.ts";
import { fillLogin, storageStatePath, submitLogin, waitForTurnstileToken } from "./support/auth.ts";
import { waitForHydration } from "./support/pages.ts";
import { failingWidgetBaseURL } from "./support/servers.ts";

function countWidgetLoads(page: Page) {
    const loads = { count: 0 };
    page.on("framenavigated", frame => {
        if (frame.url().startsWith("https://challenges.cloudflare.com/")) loads.count++;
    });
    return loads;
}

async function openPasswordForm(page: Page, url: string) {
    await page.goto(url);
    await expect(page).toHaveURL(url);
    await waitForHydration(page);
    const form = page.locator("form").filter({ has: page.getByLabel("Contraseña actual") });
    await form.getByLabel("Contraseña actual").fill("e2e-not-the-current-password");
    await form.getByLabel("Nueva contraseña", { exact: true }).fill("e2e-never-applied-password-2026");
    await form.getByLabel("Confirmar nueva contraseña").fill("e2e-never-applied-password-2026");
    return { form, submit: form.getByRole("button", { name: "Cambiar contraseña" }) };
}

test.describe("Turnstile failure", { tag: "@turnstile-failure" }, () => {
    test("blocks the login when the widget fails", async ({ page }) => {
        const loginRequests: string[] = [];
        page.on("request", request => {
            if (new URL(request.url()).pathname === "/auth/login") loginRequests.push(request.url());
        });
        await page.goto(`${failingWidgetBaseURL}/login`);
        await fillLogin(page, "web-demo", passwords["web-demo"]);
        await expect(page.getByRole("alert")).toHaveText(
            "No se ha podido completar la verificación de seguridad. Recarga la página e inténtalo de nuevo.",
        );

        await page.getByRole("button", { name: "Iniciar sesión" }).click();
        const formError = page.getByRole("alert").filter({ hasText: "Error" });
        await expect(formError).toBeFocused();
        await expect(formError).toContainText("No se ha podido completar la verificación de seguridad.");
        await expect(page).toHaveURL(/\/login$/);
        expect(loginRequests).toEqual([]);
    });

    test("shows the API rejection and resets the widget", async ({ page }) => {
        const widgetLoads = countWidgetLoads(page);
        await page.goto("/login");

        const rejection = page.waitForResponse(response => new URL(response.url()).pathname === "/auth/login");
        await submitLogin(page, "web-demo", passwords["web-demo"]);
        const loadsBeforeReset = widgetLoads.count;
        expect((await rejection).status()).toBe(400);

        const formError = page.getByRole("alert").filter({ hasText: "La verificación de seguridad ha fallado." });
        await expect(formError).toBeFocused();
        await expect(page).toHaveURL(/\/login$/);
        await expect.poll(() => widgetLoads.count).toBeGreaterThan(loadsBeforeReset);
        await waitForTurnstileToken(page);
    });

    test.describe("password change", () => {
        test.use({ storageState: storageStatePath("web-demo") });

        test("keeps the password change disabled when the widget fails", async ({ page }) => {
            const passwordRequests: string[] = [];
            page.on("request", request => {
                if (new URL(request.url()).pathname === "/api/account/password") passwordRequests.push(request.url());
            });
            const { form, submit } = await openPasswordForm(page, `${failingWidgetBaseURL}/cuenta`);

            await expect(form.getByRole("alert")).toHaveText(
                "No se ha podido completar la verificación de seguridad. Recarga la página e inténtalo de nuevo.",
            );
            await expect(submit).toBeDisabled();
            await submit.click({ force: true });
            expect(passwordRequests).toEqual([]);
        });

        test("shows the API rejection of a password change and resets the widget", async ({ page, baseURL }) => {
            const widgetLoads = countWidgetLoads(page);
            const { form, submit } = await openPasswordForm(page, `${baseURL}/cuenta`);
            await expect(submit).toBeEnabled({ timeout: 30_000 });

            const rejection = page.waitForResponse(
                response => new URL(response.url()).pathname === "/api/account/password",
            );
            const loadsBeforeReset = widgetLoads.count;
            await submit.click();
            const response = await rejection;
            expect(response.status()).toBe(400);
            expect(await response.json()).toMatchObject({ code: "turnstile_failed" });

            await expect(
                form.getByRole("alert").filter({ hasText: "La verificación de seguridad ha fallado." }),
            ).toBeVisible();
            await expect.poll(() => widgetLoads.count).toBeGreaterThan(loadsBeforeReset);
            await expect(submit).toBeEnabled({ timeout: 30_000 });
            await expect(page).toHaveURL(/\/cuenta$/);
        });
    });
});
