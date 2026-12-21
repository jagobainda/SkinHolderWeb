import { expect, test, type Page } from "@playwright/test";
import { storageStatePath } from "./support/auth.ts";
import {
    collectPageErrors,
    documentOverflow,
    filterGroup,
    showLastItemsPage,
    waitForHydration,
} from "./support/pages.ts";

const desktopViewports = [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1270 },
] as const;

const bottomMargin = 24;
const cardPadding = 16;

const card = (page: Page) => page.locator("main section.neu-card");
const rows = (page: Page) => card(page).locator("tbody tr");
const pagination = (page: Page) => page.getByRole("navigation", { name: "Posiciones en cartera" });
const firstItem = (page: Page) => rows(page).first().getByRole("link").innerText();

async function openItems(page: Page, query = "") {
    await page.goto(`/items${query}`);
    await waitForHydration(page);
}

async function expectCardAtBottom(page: Page) {
    const overflow = await documentOverflow(page);
    expect(overflow.vertical).toBeLessThanOrEqual(0);
    expect(overflow.horizontal).toBeLessThanOrEqual(0);
    const gap = await card(page).evaluate(element => window.innerHeight - element.getBoundingClientRect().bottom);
    expect(gap).toBeCloseTo(bottomMargin, 0);
}

function measureRows(page: Page) {
    return card(page).evaluate(element => {
        const heightOf = (target: Element | null | undefined) => target?.getBoundingClientRect().height ?? 0;
        const scroller = element.querySelector("table")!.parentElement!;
        const nav = element.querySelector("nav");
        return {
            free: heightOf(scroller.parentElement) - heightOf(scroller) - heightOf(nav),
            row: heightOf(element.querySelector("tbody tr")),
            hidden: scroller.scrollHeight - scroller.clientHeight,
            belowPagination: nav && element.getBoundingClientRect().bottom - nav.getBoundingClientRect().bottom,
        };
    });
}

async function expectFullOfRows(page: Page) {
    await expect
        .poll(async () => {
            const { free, row, hidden } = await measureRows(page);
            return free >= -0.5 && free < row && hidden <= 0;
        })
        .toBe(true);
    expect((await measureRows(page)).belowPagination).toBeCloseTo(cardPadding, 0);
}

test.describe("with data", () => {
    test.use({ storageState: storageStatePath("web-demo") });

    for (const viewport of desktopViewports) {
        test.describe(`at ${viewport.width}×${viewport.height}`, () => {
            test.use({ viewport });

            test("fills the card down to the margin with every row that fits", async ({ page }) => {
                const errors = collectPageErrors(page);
                await openItems(page);
                await expectCardAtBottom(page);
                await expectFullOfRows(page);

                await showLastItemsPage(page);
                await expectCardAtBottom(page);
                expect((await measureRows(page)).belowPagination).toBeCloseTo(cardPadding, 0);

                await openItems(page, "?q=case");
                await expectCardAtBottom(page);
                await expect(pagination(page)).toHaveCount(0);

                await openItems(page, "?q=zzzz");
                await expect(page.getByText("Sin coincidencias")).toBeVisible();
                await expectCardAtBottom(page);

                await page.getByRole("button", { name: "Limpiar búsqueda" }).first().click();
                await expectFullOfRows(page);
                expect(errors).toEqual([]);
            });
        });
    }

    test.describe("resizing from 1920×1080", () => {
        test.use({ viewport: { width: 1920, height: 1080 } });

        test("keeps the first visible item in both directions", async ({ page }) => {
            await openItems(page);
            await expectFullOfRows(page);
            const initialRows = await rows(page).count();
            await pagination(page).getByRole("button", { name: "Siguiente" }).click();
            await expect(pagination(page)).toContainText("Página 2");
            const anchor = await firstItem(page);

            for (const viewport of [desktopViewports[0], desktopViewports[3], desktopViewports[1]]) {
                await page.setViewportSize(viewport);
                await expectFullOfRows(page);
                await expectCardAtBottom(page);
                await expect(rows(page).getByRole("link", { name: anchor, exact: true })).toBeVisible();
            }

            await page.setViewportSize(desktopViewports[2]);
            await expect(rows(page)).toHaveCount(initialRows);
            expect(await firstItem(page)).toBe(anchor);
        });

        test("keeps the last page in range when more rows fit", async ({ page }) => {
            await page.setViewportSize(desktopViewports[0]);
            await openItems(page);
            await expectFullOfRows(page);
            await showLastItemsPage(page);
            const anchor = await firstItem(page);

            await page.setViewportSize(desktopViewports[3]);
            await expect(pagination(page)).toContainText("Página 2 de 2");
            await expect(rows(page).getByRole("link", { name: anchor, exact: true })).toBeVisible();
            await expectCardAtBottom(page);
        });

        test("keeps the keyboard focus on the pagination buttons at both ends", async ({ page }) => {
            await openItems(page);
            await expectFullOfRows(page);

            for (const name of ["Siguiente", "Anterior"]) {
                const button = pagination(page).getByRole("button", { name });
                await button.focus();
                while (await button.isEnabled()) await page.keyboard.press("Enter");
                await expect(button).toBeFocused();
                await expect(button).toHaveAttribute("aria-disabled", "true");

                const anchor = await firstItem(page);
                await page.keyboard.press("Enter");
                await page.keyboard.press("Space");
                await button.click({ force: true });
                await expect(button).toBeFocused();
                expect(await firstItem(page)).toBe(anchor);
            }

            await expect(pagination(page)).toContainText("Página 1");
        });

        test("returns to the first page after sorting, searching or filtering", async ({ page }) => {
            await openItems(page);
            const next = pagination(page).getByRole("button", { name: "Siguiente" });
            const search = page.getByRole("searchbox", { name: "Buscar por nombre" });

            await next.click();
            await page.getByRole("button", { name: /Ordenar por Cant\./ }).click();
            await expect(pagination(page)).toContainText("Página 1");

            await next.click();
            await search.fill("a");
            await expect(pagination(page)).toContainText("Página 1");

            await search.fill("");
            await next.click();
            await filterGroup(page, "Mercado").getByText("Steam", { exact: true }).click();
            await expect(pagination(page)).toContainText("Página 1");
        });

        test("stacks eight rows below xl and returns to the table", async ({ page }) => {
            await openItems(page);
            await page.setViewportSize({ width: 1279, height: 900 });
            await expect(rows(page)).toHaveCount(8);
            const overflow = await documentOverflow(page);
            expect(overflow.vertical).toBeGreaterThan(0);
            expect(overflow.horizontal).toBeLessThanOrEqual(0);

            await page.setViewportSize(desktopViewports[2]);
            await expectFullOfRows(page);
            await expectCardAtBottom(page);
        });

        test("keeps at least three rows and scrolls the page in a short window", async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 600 });
            await openItems(page);
            await expectFullOfRows(page);
            expect(await rows(page).count()).toBeGreaterThanOrEqual(3);
            expect((await documentOverflow(page)).vertical).toBeGreaterThan(0);
            const gap = await card(page).evaluate(
                element =>
                    document.documentElement.scrollHeight - element.getBoundingClientRect().bottom - window.scrollY,
            );
            expect(Math.abs(gap - bottomMargin)).toBeLessThanOrEqual(1);
        });

        test("jumps to numbered pages and indicates the current page and ellipsis", async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 600 });
            await openItems(page);
            await expectFullOfRows(page);
            const nav = pagination(page);
            await expect(nav.getByRole("button", { name: "Anterior" })).toBeDisabled();
            await expect(nav.getByRole("button", { name: "1", exact: true })).toHaveAttribute("aria-current", "page");
            await expect(nav.locator('li[aria-hidden="true"]')).toHaveText("…");
            const last = nav.getByRole("button").nth(-2);
            const pageNumber = await last.innerText();
            await last.click();
            await expect(nav.getByRole("button", { name: pageNumber, exact: true })).toHaveAttribute(
                "aria-current",
                "page",
            );
            await expect(nav.getByRole("button", { name: "Siguiente" })).toBeDisabled();
        });
    });
});

test.describe("without holdings", () => {
    test.use({ storageState: storageStatePath("web-empty") });

    test("extends the empty card to the margin", async ({ page }) => {
        await openItems(page);
        await expect(page.getByText("Todavía no tienes posiciones ni registros")).toBeVisible();
        await expectCardAtBottom(page);
    });
});
