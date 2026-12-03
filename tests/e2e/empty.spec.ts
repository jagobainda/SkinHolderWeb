import { expect, test } from "@playwright/test";
import { storageStatePath } from "./support/auth.ts";
import { collectPageErrors, sections, waitForHydration } from "./support/pages.ts";

test.use({ storageState: storageStatePath("web-empty") });

test("shows the empty state for an account without registros", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto("/");
    await waitForHydration(page);
    await expect(page.getByText("Todavía no tienes registros")).toBeVisible();

    for (const section of sections) {
        const response = await page.goto(section.path);
        expect(response?.status()).toBe(200);
        await waitForHydration(page);
        await expect(page.locator("h1")).toHaveCount(1);
        await expect(page.locator("h1")).toHaveText(section.nav);
    }

    expect(errors).toEqual([]);
});
