import type { PlaywrightTestConfig } from "@playwright/test";

type WebServer = NonNullable<Exclude<PlaywrightTestConfig["webServer"], unknown[]>>;

export const apiBaseUrl = process.env.API_BASE_URL ?? "http://127.0.0.1:5071";
export const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4310";
export const offlineBaseURL = process.env.E2E_OFFLINE_BASE_URL ?? "http://127.0.0.1:4311";
export const failingWidgetBaseURL = process.env.E2E_FAILING_WIDGET_BASE_URL ?? "http://127.0.0.1:4312";

const unreachableApiUrl = "http://127.0.0.1:9";
const sessionDir = ".data/e2e-sessions";

interface ServerOptions {
    url: string;
    api: string;
    outDir?: string;
    buildSiteKey?: string;
}

export function productionServer({ url, api, outDir = "dist", buildSiteKey }: ServerOptions): WebServer {
    const start = `node ${outDir}/server/entry.mjs`;

    return {
        command: buildSiteKey ? `npm run build -- --outDir ${outDir} && ${start}` : start,
        url: `${url}/login`,
        reuseExistingServer: true,
        timeout: 240_000,
        env: {
            HOST: "127.0.0.1",
            PORT: new URL(url).port,
            API_BASE_URL: api,
            SESSION_DIR: sessionDir,
            TRUSTED_IP_HEADER: "x-real-ip",
            ...(buildSiteKey ? { PUBLIC_TURNSTILE_SITE_KEY: buildSiteKey } : {}),
        },
    };
}

export const passingWidgetServer = productionServer({
    url: baseURL,
    api: apiBaseUrl,
    buildSiteKey: "1x00000000000000000000AA",
});

export const defaultServers = [passingWidgetServer, productionServer({ url: offlineBaseURL, api: unreachableApiUrl })];

export const turnstileFailureServers = [
    passingWidgetServer,
    productionServer({
        url: failingWidgetBaseURL,
        api: apiBaseUrl,
        outDir: "dist/e2e-turnstile-failure",
        buildSiteKey: "2x00000000000000000000AB",
    }),
];
