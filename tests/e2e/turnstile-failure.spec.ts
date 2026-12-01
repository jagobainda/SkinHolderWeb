import { expect, test } from "@playwright/test";
import { passwords } from "./fixtures/users.ts";
import { fillLogin, submitLogin, waitForTurnstileToken } from "./support/auth.ts";
import { failingWidgetBaseURL } from "./support/servers.ts";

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
        let widgetLoads = 0;
        page.on("framenavigated", frame => {
            if (frame.url().startsWith("https://challenges.cloudflare.com/")) widgetLoads++;
        });
        await page.goto("/login");

        const rejection = page.waitForResponse(response => new URL(response.url()).pathname === "/auth/login");
        await submitLogin(page, "web-demo", passwords["web-demo"]);
        const loadsBeforeReset = widgetLoads;
        expect((await rejection).status()).toBe(400);

        const formError = page.getByRole("alert").filter({ hasText: "La verificación de seguridad ha fallado." });
        await expect(formError).toBeFocused();
        await expect(page).toHaveURL(/\/login$/);
        await expect.poll(() => widgetLoads).toBeGreaterThan(loadsBeforeReset);
        await waitForTurnstileToken(page);
    });
});
