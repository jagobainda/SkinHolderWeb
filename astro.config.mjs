import { defineConfig, envField, fontProviders } from "astro/config";
import node from "@astrojs/node";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { MAX_REQUEST_BODY_BYTES } from "./src/lib/request-limits.ts";
import { SITE_URL } from "./src/lib/seo.ts";

export default defineConfig({
    site: SITE_URL,
    output: "server",
    adapter: node({ mode: "standalone", bodySizeLimit: MAX_REQUEST_BODY_BYTES }),
    server: { host: "127.0.0.1" },
    devToolbar: { enabled: false },
    integrations: [react()],
    vite: {
        plugins: [tailwindcss()],
    },
    fonts: [
        {
            provider: fontProviders.local(),
            name: "Manrope",
            cssVariable: "--font-manrope",
            fallbacks: ["ui-rounded", "system-ui", "Segoe UI", "Helvetica Neue", "Arial", "sans-serif"],
            options: {
                variants: [
                    {
                        weight: "200 800",
                        style: "normal",
                        display: "swap",
                        src: ["@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2"],
                    },
                ],
            },
        },
    ],
    session: {
        driver: { entrypoint: new URL("./src/lib/session-driver.ts", import.meta.url) },
        cookie: {
            name: "__Host-sh_session",
            secure: true,
            sameSite: "lax",
            path: "/",
            maxAge: 7 * 24 * 60 * 60,
        },
    },
    security: {
        checkOrigin: true,
        allowedDomains: [{ protocol: "https", hostname: new URL(SITE_URL).hostname }],
        csp: {
            algorithm: "SHA-256",
            directives: [
                "default-src 'self'",
                "base-uri 'self'",
                "object-src 'none'",
                "frame-ancestors 'none'",
                "form-action 'self'",
                "img-src 'self' data:",
                "connect-src 'self'",
            ],
            scriptDirective: { resources: ["'self'"], strictDynamic: false },
            styleDirective: { resources: ["'self'"] },
        },
    },
    env: {
        schema: {
            API_BASE_URL: envField.string({
                context: "server",
                access: "secret",
                url: true,
                default: "http://127.0.0.1:5071",
            }),
            TRUSTED_IP_HEADER: envField.string({ context: "server", access: "secret", optional: true }),
            SESSION_DIR: envField.string({ context: "server", access: "secret", default: "./.data/sessions" }),
            API_TIMEOUT_MS: envField.number({
                context: "server",
                access: "secret",
                int: true,
                min: 1,
                max: 2147483647,
                default: 10000,
            }),
            PUBLIC_TURNSTILE_SITE_KEY: envField.string({
                context: "client",
                access: "public",
                default: "1x00000000000000000000AA",
            }),
        },
        validateSecrets: false,
    },
});
