import type { APIContext } from "astro";
import { expect, it, vi } from "vitest";
import { TURNSTILE_ORIGIN, allowTurnstile } from "../../src/lib/csp";

it("adds only the Turnstile origin to the script, frame and connect sources", () => {
    const csp = {
        insertDirective: vi.fn(),
        insertScriptResource: vi.fn(),
        insertScriptHash: vi.fn(),
        insertStyleResource: vi.fn(),
        insertStyleHash: vi.fn(),
    } satisfies NonNullable<APIContext["csp"]>;

    allowTurnstile(csp);

    expect(TURNSTILE_ORIGIN).toBe("https://challenges.cloudflare.com");
    expect(csp.insertScriptResource.mock.calls).toEqual([[TURNSTILE_ORIGIN]]);
    expect(csp.insertDirective.mock.calls).toEqual([
        [`frame-src ${TURNSTILE_ORIGIN}`],
        [`connect-src 'self' ${TURNSTILE_ORIGIN}`],
    ]);
    expect(csp.insertScriptHash).not.toHaveBeenCalled();
    expect(csp.insertStyleResource).not.toHaveBeenCalled();
    expect(csp.insertStyleHash).not.toHaveBeenCalled();
    const inserted = [...csp.insertScriptResource.mock.calls, ...csp.insertDirective.mock.calls].flat().join(" ");
    expect(inserted).not.toContain("'unsafe-inline'");
    expect(inserted).not.toContain("*");
});

it("does nothing without a content security policy", () => {
    expect(() => allowTurnstile(undefined)).not.toThrow();
});
