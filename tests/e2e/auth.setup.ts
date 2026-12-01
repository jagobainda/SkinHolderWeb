import { test as setup } from "@playwright/test";
import { login, storageStatePath } from "./support/auth.ts";

for (const username of ["web-demo", "web-empty"] as const) {
    setup(`signs in ${username}`, async ({ page }) => {
        await login(page, username);
        await page.context().storageState({ path: storageStatePath(username) });
    });
}
