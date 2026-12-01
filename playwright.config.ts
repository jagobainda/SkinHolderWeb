import { defineConfig, devices } from "@playwright/test";
import { baseURL, defaultServers } from "./tests/e2e/support/servers.ts";

export default defineConfig({
    testDir: "tests/e2e",
    globalSetup: "./tests/e2e/support/global-setup.ts",
    workers: 1,
    timeout: 60_000,
    expect: { timeout: 10_000 },
    reporter: [["list"], ["html", { open: "never" }]],
    use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        baseURL,
        locale: "es-ES",
        timezoneId: "Europe/Madrid",
        extraHTTPHeaders: { "x-real-ip": "127.0.0.1" },
        trace: "retain-on-failure",
    },
    projects: [
        { name: "setup", testMatch: /auth\.setup\.ts/ },
        { name: "default", dependencies: ["setup"], grepInvert: /@short-token|@turnstile-failure|@screenshots/ },
        { name: "short-token", grep: /@short-token/ },
        { name: "screenshots", dependencies: ["setup"], grep: /@screenshots/ },
    ],
    webServer: defaultServers,
});
