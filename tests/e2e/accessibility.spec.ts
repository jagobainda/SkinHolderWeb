import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { storageStatePath, waitForTurnstileToken } from "./support/auth.ts";
import { offlineBaseURL } from "./support/servers.ts";
import { dataPages, viewports, waitForHydration } from "./support/pages.ts";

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

        test("not found", async ({ page }) => {
            await page.goto("/no-existe");
            await expectNoViolations(page);
        });

        test.describe("signed in", () => {
            test.use({ storageState: storageStatePath("web-demo") });

            test("unavailable API error", async ({ page }) => {
                const response = await page.goto(`${offlineBaseURL}/`);
                expect(response?.status()).toBe(503);
                await expectNoViolations(page);
            });

            for (const target of dataPages) {
                test(target.name, async ({ page }) => {
                    await page.goto(target.path);
                    await waitForHydration(page);
                    await expectNoViolations(page);
                });
            }
        });
    });
}
