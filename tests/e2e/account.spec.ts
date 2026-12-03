import { randomUUID } from "node:crypto";
import { devices, expect, test, type Browser, type Page } from "@playwright/test";
import { passwords } from "./fixtures/users.ts";
import { login, newLoggedInPage, storageStatePath, submitLogin } from "./support/auth.ts";
import { waitForHydration } from "./support/pages.ts";

const temporaryPassword = "e2e-temporary-password-2026";
const openedPages: Page[] = [];

test.afterEach(async () => {
    await Promise.all(openedPages.splice(0).map(page => page.context().close()));
});

async function signInTwice(browser: Browser) {
    const marker = `E2E/${randomUUID()}`;
    const userAgent = (label: string) => `${devices["Desktop Chrome"].userAgent} ${marker}-${label}`;
    const current = await newLoggedInPage(browser, "web-pass", { userAgent: userAgent("current") });
    const other = await newLoggedInPage(browser, "web-pass", { userAgent: userAgent("other") });
    openedPages.push(current, other);
    await current.goto("/cuenta");
    const otherRow = current.getByRole("row").filter({ has: current.locator(`[title$="${marker}-other"]`) });
    return { current, other, otherRow };
}

async function expectSignedOut(page: Page) {
    await page.goto("/cuenta");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fcuenta$/);
}

function confirmDialog(page: Page) {
    return page.getByRole("dialog");
}

test("revokes another session and then the current one", async ({ browser }) => {
    const { current, other, otherRow } = await signInTwice(browser);

    await otherRow.getByRole("button", { name: /^Cerrar sesión:/ }).click();
    await confirmDialog(current).getByRole("button", { name: "Cerrar sesión", exact: true }).click();
    await expect(current.getByRole("status").filter({ hasText: "Sesión cerrada correctamente." })).toBeVisible();
    await expect(otherRow).toHaveCount(0);
    await expectSignedOut(other);

    const currentRow = current.getByRole("row").filter({ hasText: "Esta sesión" });
    await currentRow.getByRole("button", { name: /^Cerrar sesión:/ }).click();
    await expect(confirmDialog(current)).toContainText("Es la sesión que estás usando ahora.");
    await confirmDialog(current).getByRole("button", { name: "Cerrar sesión", exact: true }).click();
    await expect(current).toHaveURL(/\/login\?status=logged_out$/);
    await expectSignedOut(current);
});

test("signs out on every device", async ({ browser }) => {
    const { current, other } = await signInTwice(browser);

    await current.getByRole("button", { name: "Cerrar sesión en todos los dispositivos" }).click();
    await confirmDialog(current).getByRole("button", { name: "Cerrar todas" }).click();

    await expect(current).toHaveURL(/\/login\?status=logged_out$/);
    await expectSignedOut(current);
    await expectSignedOut(other);
});

test("changes the password, keeps the current session and revokes the others", async ({ browser }) => {
    const { current, other } = await signInTwice(browser);
    const form = current.locator("form").filter({ has: current.getByLabel("Contraseña actual") });
    const submit = form.getByRole("button", { name: "Cambiar contraseña" });
    const fill = async (currentPassword: string, newPassword: string, confirmPassword: string) => {
        await form.getByLabel("Contraseña actual").fill(currentPassword);
        await form.getByLabel("Nueva contraseña", { exact: true }).fill(newPassword);
        await form.getByLabel("Confirmar nueva contraseña").fill(confirmPassword);
        await expect(submit).toBeEnabled({ timeout: 30_000 });
        await submit.click();
    };

    await expect(submit).toBeEnabled({ timeout: 30_000 });
    await submit.click();
    await expect(form).toContainText("Introduce tu contraseña actual.");
    await expect(form).toContainText("Introduce la nueva contraseña.");

    await fill(passwords["web-pass"], "short", "short");
    await expect(form).toContainText("La nueva contraseña debe tener entre 15 y 128 caracteres.");

    await fill(passwords["web-pass"], temporaryPassword, `${temporaryPassword}-x`);
    await expect(form).toContainText("Las contraseñas nuevas no coinciden.");

    await fill(passwords["web-pass"], passwords["web-pass"], passwords["web-pass"]);
    await expect(form).toContainText("La nueva contraseña no puede ser igual a la actual.");

    const change = current.waitForRequest(
        request => new URL(request.url()).pathname === "/api/account/password" && request.method() === "PUT",
    );
    await fill(passwords["web-pass"], temporaryPassword, temporaryPassword);
    expect((await change).postDataJSON()).toMatchObject({ turnstileToken: expect.any(String) });
    await expect(form.getByRole("status")).toContainText("Contraseña actualizada correctamente.");

    await expectSignedOut(other);
    await current.reload();
    await expect(current).toHaveURL(/\/cuenta$/);
    await expect(current.getByRole("row").filter({ hasText: "Esta sesión" })).toHaveCount(1);

    await fill(temporaryPassword, passwords["web-pass"], passwords["web-pass"]);
    await expect(form.getByRole("status")).toContainText("Contraseña actualizada correctamente.");
});

test.describe("sessions table", () => {
    test.use({ storageState: storageStatePath("web-demo") });

    test("keeps the session buttons inside the table container", async ({ page }) => {
        await page.goto("/cuenta");
        await waitForHydration(page);
        const buttons = page.getByRole("button", { name: /^Cerrar sesión:/ });
        await expect(buttons).not.toHaveCount(0);

        for (const button of await buttons.all()) {
            const margins = await button.evaluate(element => {
                const container = element.closest("table")!.parentElement!;
                const box = element.getBoundingClientRect();
                const frame = container.getBoundingClientRect();
                return {
                    left: box.left - frame.left,
                    right: frame.right - box.right,
                    overflow: container.scrollWidth - container.clientWidth,
                };
            });
            expect(margins.left).toBeGreaterThanOrEqual(0);
            expect(margins.right).toBeGreaterThanOrEqual(0);
            expect(margins.overflow).toBeLessThanOrEqual(0);
        }
    });
});

test("deletes the account after confirming the password", async ({ page }) => {
    await login(page, "web-delete");
    await page.goto("/cuenta");

    await page.getByRole("button", { name: "Eliminar cuenta" }).click();
    const dialog = confirmDialog(page);
    await expect(dialog).toContainText("¿Estás seguro de que quieres eliminar tu cuenta?");

    await dialog.getByLabel("Contraseña de confirmación").fill("not-the-right-password");
    await dialog.getByRole("button", { name: "Eliminar cuenta" }).click();
    await expect(dialog).toContainText("La contraseña actual es incorrecta.");
    await expect(page).toHaveURL(/\/cuenta$/);

    await dialog.getByLabel("Contraseña de confirmación").fill(passwords["web-delete"]);
    await dialog.getByRole("button", { name: "Eliminar cuenta" }).click();
    await expect(page).toHaveURL(/\/login\?status=account_deleted$/);
    await expect(page.getByRole("status")).toContainText("Tu cuenta se ha eliminado correctamente.");

    await submitLogin(page, "web-delete", passwords["web-delete"]);
    await expect(page.getByRole("alert").filter({ hasText: "Usuario o contraseña incorrectos." })).toBeVisible();
    await expect(page).toHaveURL(/\/login\?status=account_deleted$/);
});
