import { expect, test, type Page } from "@playwright/test";
import { storageStatePath } from "./support/auth.ts";
import { filterGroup, sections, waitForHydration } from "./support/pages.ts";

test.use({ storageState: storageStatePath("web-demo") });

async function openEvolution(page: Page) {
    await page.goto("/evolucion");
    await waitForHydration(page);
    await expect(filterGroup(page, "Mercado").getByRole("radio").first()).toBeAttached();
}

async function intermediateIndicatorFrames(page: Page, group: string, option: string) {
    const offsets = await page.evaluate(
        async ({ group, option }) => {
            const fieldset = [...document.querySelectorAll("fieldset")].find(
                candidate => candidate.querySelector("legend")?.textContent === group,
            );
            const indicator = fieldset?.querySelector<HTMLElement>("span[aria-hidden='true']");
            const label = [...(fieldset?.querySelectorAll("label") ?? [])].find(
                candidate => candidate.textContent === option,
            );
            if (!indicator || !label) throw new Error(`Missing ${group} ${option}`);

            const offset = () => Math.abs(indicator.getBoundingClientRect().left - label.getBoundingClientRect().left);
            const offsets = [offset()];
            label.click();
            for (let frame = 0; frame < 8; frame++) {
                await new Promise(resolve => requestAnimationFrame(resolve));
                offsets.push(offset());
            }
            return offsets;
        },
        { group, option },
    );
    const [distance] = offsets;
    expect(distance).toBeGreaterThan(50);
    return offsets.filter(value => value > 3 && value < distance - 3).length;
}

async function expectIndicatorOn(page: Page, group: string, option: string) {
    const fieldset = filterGroup(page, group);
    const indicator = fieldset.locator("span[aria-hidden='true']").first();
    const label = fieldset.locator("label").filter({ hasText: option });
    await expect
        .poll(async () => Math.abs((await indicator.boundingBox())!.x - (await label.boundingBox())!.x))
        .toBeLessThan(1);
}

test("moves keyboard focus through the skip link and the primary navigation", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);

    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Ir al contenido principal" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("main#main")).toBeFocused();

    await page.goto("/");
    const navigation = page.getByRole("banner").getByRole("navigation");
    for (let presses = 0; presses < 5; presses++) {
        await page.keyboard.press("Tab");
        if (
            await navigation
                .getByRole("link", { name: sections[0].nav })
                .evaluate(link => link === document.activeElement)
        )
            break;
    }

    for (const section of sections) {
        const link = navigation.getByRole("link", { name: section.nav });
        await expect(link).toBeFocused();
        await expect(link).toHaveCSS("outline-style", "solid");
        await expect(link).toHaveCSS("outline-width", "2px");
        await page.keyboard.press("Tab");
    }
});

test("changes a segmented control with the arrow keys", async ({ page }) => {
    await openEvolution(page);
    const market = filterGroup(page, "Mercado");
    await market.getByRole("radio", { name: "Todos" }).focus();

    const response = page.waitForResponse(candidate => new URL(candidate.url()).pathname === "/api/stats/evolution");
    await page.keyboard.press("ArrowRight");
    const steam = market.getByRole("radio", { name: "Steam" });
    await expect(steam).toBeChecked();
    await expect(steam).toBeFocused();
    await expect(market.locator("label").filter({ hasText: "Steam" })).toHaveCSS("outline-style", "solid");
    expect((await response).status()).toBe(200);
    await expect(page).toHaveURL(/market=steam/);
    await expectIndicatorOn(page, "Mercado", "Steam");
});

test("keeps the last choice when a segmented control changes twice quickly", async ({ page }) => {
    await openEvolution(page);
    const market = filterGroup(page, "Mercado");

    await market.getByText("Steam", { exact: true }).click();
    await market.getByText("CSFloat", { exact: true }).click();

    await expect(market.getByRole("radio", { name: "CSFloat" })).toBeChecked();
    await expect(page).toHaveURL(/market=csfloat/);
    await expectIndicatorOn(page, "Mercado", "CSFloat");
    await expect(page.getByRole("status").filter({ hasText: "Cargando" })).toHaveCount(0);
});

test("animates the segmented indicator with a spring", async ({ page }) => {
    await openEvolution(page);
    expect(await intermediateIndicatorFrames(page, "Mercado", "CSFloat")).toBeGreaterThan(0);
    await expectIndicatorOn(page, "Mercado", "CSFloat");
});

test("closes the confirmation dialog with Escape and returns the focus", async ({ page }) => {
    await page.goto("/cuenta");
    await waitForHydration(page);
    const trigger = page.getByRole("button", { name: "Cerrar sesión en todos los dispositivos" });

    await trigger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(":focus")).toHaveCount(1);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
});

test.describe("mobile", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("closes the navigation menu with Escape and returns the focus", async ({ page }) => {
        await page.goto("/");
        const trigger = page.getByRole("button", { name: "Menú", exact: true });

        await trigger.focus();
        await page.keyboard.press("Enter");
        const menu = page.getByRole("dialog", { name: "Navegación" });
        await expect(menu).toBeVisible();
        await expect(trigger).toHaveAttribute("aria-expanded", "true");

        await page.keyboard.press("Escape");
        await expect(menu).toBeHidden();
        await expect(trigger).toBeFocused();
        await expect(trigger).toHaveAttribute("aria-expanded", "false");
    });
});

test.describe("reduced motion", () => {
    test.use({ contextOptions: { reducedMotion: "reduce" } });

    test("moves the segmented indicator without animation", async ({ page }) => {
        await openEvolution(page);
        expect(await intermediateIndicatorFrames(page, "Mercado", "CSFloat")).toBe(0);
        await expectIndicatorOn(page, "Mercado", "CSFloat");
        await expect(page.getByRole("banner").getByRole("link", { name: "02 Evolución" })).toHaveCSS(
            "transition-duration",
            "1e-05s",
        );
    });

    test("opens the mobile menu without a transform", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/");
        await page.getByRole("button", { name: "Menú", exact: true }).click();
        const menu = page.getByRole("dialog", { name: "Navegación" });
        await expect(menu).toBeVisible();
        expect(await menu.evaluate(element => getComputedStyle(element).transform)).toBe("none");
    });
});
