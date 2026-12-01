import { defineConfig } from "@playwright/test";
import baseConfig from "./playwright.config.ts";
import { turnstileFailureServers } from "./tests/e2e/support/servers.ts";

export default defineConfig({
    ...baseConfig,
    projects: [{ name: "turnstile-failure", grep: /@turnstile-failure/ }],
    webServer: turnstileFailureServers,
});
