import { expect, test } from "@playwright/test";
import type { AttributionDto, Market, RegistrosPageDto } from "../../src/lib/api/types.ts";
import { formatSignedMoney } from "../../src/lib/format.ts";
import { storageStatePath } from "./support/auth.ts";
import { collectPageErrors, waitForHydration } from "./support/pages.ts";

test.use({ storageState: storageStatePath("web-demo") });

const comparisons = [
    {
        registroId: 78,
        previousId: 77,
        chosenId: 70,
        markets: ["steam", "csfloat", "buff"],
        missingMarkets: [],
    },
    {
        registroId: 40,
        previousId: 39,
        chosenId: 12,
        markets: ["steam", "csfloat"],
        missingMarkets: ["buff"],
    },
] as const;

for (const comparison of comparisons) {
    test(`compares registro ${comparison.registroId} with a chosen earlier registro`, async ({ page }) => {
        const errors = collectPageErrors(page);
        await page.goto(`/registros/${comparison.registroId}`);
        await waitForHydration(page);

        await expect(page.locator('select[name="compareTo"]')).toHaveCount(1);
        await expect(page.getByLabel("Comparar con el registro nº")).toHaveCount(0);
        const select = page.getByLabel("Comparar con", { exact: true });
        await expect(select).toHaveValue(String(comparison.previousId));
        const optionIds = (await select.locator("option").allTextContents()).map(label =>
            Number(/^#(\d+) · /.exec(label)?.[1]),
        );
        expect(optionIds).toEqual(
            Array.from({ length: comparison.registroId - 1 }, (_, index) => comparison.registroId - 1 - index),
        );

        const registros = (await (
            await page.request.get("/api/stats/registros?market=all&page=1&pageSize=100")
        ).json()) as RegistrosPageDto;
        const totals = new Map(registros.items.map(row => [row.registro.registroId, row.totals]));
        const expectedChange = (market: Market) =>
            totals.get(comparison.registroId)![market]! - totals.get(comparison.chosenId)![market]!;

        const response = page.waitForResponse(
            candidate => new URL(candidate.url()).pathname === "/api/stats/attribution" && candidate.ok(),
        );
        await select.selectOption(String(comparison.chosenId));
        const attribution = (await (await response).json()) as AttributionDto;

        expect(new URL(page.url()).searchParams.get("compareTo")).toBe(String(comparison.chosenId));
        await expect(select).toHaveValue(String(comparison.chosenId));
        expect(attribution.baseline?.registroId).toBe(comparison.chosenId);
        await expect(page.getByText("Comparado frente a:")).toContainText(`#${comparison.chosenId} ·`);
        const totalChanges = page
            .locator("main dl > div")
            .filter({ has: page.getByText("Cambio real total", { exact: true }) })
            .locator("dd");
        for (const market of comparison.markets) {
            expect(attribution.markets[market]?.totalChange?.absolute).toBeCloseTo(expectedChange(market), 2);
            await expect(
                totalChanges.getByText(formatSignedMoney(expectedChange(market)), { exact: true }),
            ).toBeVisible();
        }
        for (const market of comparison.missingMarkets) {
            expect(attribution.markets[market]?.totalChange).toBeNull();
            await expect(
                page
                    .getByRole("paragraph")
                    .filter({ hasText: "No hay totales comparables en este mercado para construir la atribución." }),
            ).toBeVisible();
        }

        await page.reload();
        await waitForHydration(page);
        await expect(select).toHaveValue(String(comparison.chosenId));

        await page.goto(`/registros/${comparison.registroId}?compareTo=999`);
        await waitForHydration(page);
        await expect(select).toHaveValue(String(comparison.previousId));

        expect(errors).toEqual([]);
    });
}

test("keeps the current comparison when the attribution request fails", async ({ page }) => {
    await page.goto("/registros/78?market=all&compareTo=70");
    await waitForHydration(page);
    const select = page.getByLabel("Comparar con", { exact: true });
    await expect(select).toHaveValue("70");

    await page.route("**/api/stats/attribution?*", route =>
        route.fulfill({
            status: 503,
            contentType: "application/json",
            json: { code: "api_unavailable", message: "El servicio no está disponible en este momento." },
        }),
    );
    await select.selectOption("60");

    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(select).toHaveValue("70");
    expect(new URL(page.url()).searchParams.get("compareTo")).toBe("70");
    await page.unrouteAll();
});
