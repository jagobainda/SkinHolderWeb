import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import type { TokenResponse } from "../../src/lib/api/types.ts";
import { passwords } from "./fixtures/users.ts";
import { storageStatePath } from "./support/auth.ts";
import { apiBaseUrl } from "./support/servers.ts";

const username = "web-demo";

test.use({ storageState: storageStatePath(username) });

test("labels CLI sessions by client and device in activity", async ({ page }) => {
    const deviceName = `Playwright ${randomUUID()}`;
    const login = await fetch(`${apiBaseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password: passwords[username], client: "cli", deviceName }),
        signal: AbortSignal.timeout(10_000),
    });
    expect(login.status).toBe(200);
    const { refreshToken }: TokenResponse = await login.json();

    try {
        await page.goto("/actividad");

        const byClient = page.getByRole("table", { name: "Inicios de sesión agrupados por cliente", exact: true });
        await expect(byClient.getByRole("cell", { name: "CLI", exact: true })).toBeVisible();

        const byDevice = page.getByRole("table", { name: "Inicios de sesión agrupados por cliente y dispositivo" });
        const device = byDevice
            .getByRole("row")
            .filter({ has: page.getByRole("cell", { name: deviceName, exact: true }) });
        await expect(device.getByRole("cell", { name: "CLI", exact: true })).toBeVisible();
    } finally {
        const logout = await fetch(`${apiBaseUrl}/auth/logout`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refreshToken }),
            signal: AbortSignal.timeout(10_000),
        });
        expect(logout.status).toBe(204);
    }
});
