import { getViteConfig } from "astro/config";
import type { ViteUserConfig } from "vitest/config";

export default getViteConfig({
    test: {
        environment: "node",
        include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts"],
        exclude: ["tests/e2e/**"],
    },
} satisfies ViteUserConfig);
