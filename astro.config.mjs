import { defineConfig } from "astro/config";
import node from "@astrojs/node";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import icon from "astro-icon";
import { SITE_URL } from "./src/lib/seo.ts";

export default defineConfig({
    site: SITE_URL,
    output: "server",
    adapter: node({ mode: "standalone" }),
    integrations: [icon(), react()],
    vite: {
        plugins: [tailwindcss()],
    },
    security: {
        checkOrigin: true,
    },
});
