import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { storageStatePath, waitForTurnstileToken } from "./support/auth.ts";
import { offlineBaseURL } from "./support/servers.ts";
import { dataPages, sections, showLastItemsPage, viewports, waitForHydration } from "./support/pages.ts";

async function expectNoViolations(page: Page) {
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const violations = results.violations.map(violation => ({
        rule: violation.id,
        targets: violation.nodes.map(node => node.target.join(" ")),
    }));
    expect(violations).toEqual([]);
}

for (const viewport of viewports) {
    test.describe(`axe at ${viewport.name} px`, () => {
        test.use({ viewport: { width: viewport.width, height: viewport.height } });

        test("login", async ({ page }) => {
            await page.goto("/login");
            await waitForHydration(page);
            await waitForTurnstileToken(page);
            await expectNoViolations(page);
        });

        test("login with the request access dialog open", async ({ page }) => {
            await page.goto("/login");
            await waitForHydration(page);
            await page.getByRole("button", { name: "Solicitar acceso" }).click();
            const dialog = page.getByRole("dialog", { name: "Solicitar acceso" });
            await expect(dialog).toBeVisible();
            await expect.poll(() => dialog.evaluate(element => element.style.cssText)).toBe("");
            await expectNoViolations(page);
        });

        test("not found", async ({ page }) => {
            await page.goto("/no-existe");
            await expectNoViolations(page);
        });

        test("server error", async ({ page }) => {
            await page.goto("/500");
            await expectNoViolations(page);
        });

        test.describe("signed in", () => {
            test.use({ storageState: storageStatePath("web-demo") });

            test("unavailable API error", async ({ page }) => {
                const response = await page.goto(`${offlineBaseURL}/`);
                expect(response?.status()).toBe(503);
                await expectNoViolations(page);
            });

            test("not found", async ({ page }) => {
                await page.goto("/no-existe");
                await expectNoViolations(page);
            });

            for (const target of dataPages) {
                test(target.name, async ({ page }) => {
                    await page.goto(target.path);
                    await waitForHydration(page);
                    await expectNoViolations(page);
                });
            }

            test("last page of items", async ({ page }) => {
                await page.goto("/items");
                await waitForHydration(page);
                await showLastItemsPage(page);
                await expectNoViolations(page);
            });

            if (viewport.width < 1280) {
                test("navigation menu open", async ({ page }) => {
                    await page.goto("/");
                    await page.getByRole("button", { name: "Menú", exact: true }).click();
                    const menu = page.getByRole("dialog", { name: "Navegación" });
                    await expect(menu).toBeVisible();
                    await expect.poll(() => menu.evaluate(element => element.style.transform)).toBe("");
                    await expectNoViolations(page);
                });
            }
        });

        test.describe("empty account", () => {
            test.use({ storageState: storageStatePath("web-empty") });

            for (const section of sections) {
                test(`${section.name} empty`, async ({ page }) => {
                    await page.goto(section.path);
                    await waitForHydration(page);
                    await expectNoViolations(page);
                });
            }
        });
    });
}
