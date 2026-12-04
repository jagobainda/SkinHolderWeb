import { apiBaseUrl } from "./servers.ts";

export default async function globalSetup() {
    const response = await fetch(`${apiBaseUrl}/`, { signal: AbortSignal.timeout(5_000) }).catch(() => undefined);
    if (!response?.ok) {
        throw new Error(
            `SkinHolderAPI is not responding at ${apiBaseUrl}. Start the local API with a freshly seeded database before running the end-to-end suite, as described in .agents/testing.md.`,
        );
    }
}
