import { expect, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";
import { passwords, type Username } from "../fixtures/users.ts";

export const storageStatePath = (username: Username) => `test-results/.auth/${username}.json`;

export async function fillLogin(page: Page, username: string, password: string) {
    await page.getByLabel("Usuario").fill(username);
    await page.getByLabel("Contraseña").fill(password);
}

export async function waitForTurnstileToken(page: Page) {
    await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", { timeout: 30_000 });
}

export async function submitLogin(page: Page, username: string, password: string) {
    await fillLogin(page, username, password);
    await waitForTurnstileToken(page);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
}

export async function login(page: Page, username: Username, password: string = passwords[username]) {
    await page.goto("/login");
    await submitLogin(page, username, password);
    await expect(page).not.toHaveURL(/\/login/);
}

export async function newLoggedInPage(
    browser: Browser,
    username: Username,
    options: BrowserContextOptions = {},
    password?: string,
) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await login(page, username, password);
    return page;
}
