import { expect, test, type Page } from "@playwright/test";
import { storageStatePath } from "./support/auth.ts";
import { documentOverflow, waitForHydration } from "./support/pages.ts";

const viewports = [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
] as const;

const card = (page: Page) => page.locator("main section.neu-card").last();
const rows = (page: Page) => card(page).locator("tbody tr");
const pagination = (page: Page) => page.getByRole("navigation", { name: "Paginación de registros" });

function measure(page: Page) {
    return card(page).evaluate(element => {
        const table = element.querySelector("table")!;
        const scroller = table.parentElement!;
        const nav = element.querySelector("nav")!;
        return {
            gap: window.innerHeight - element.getBoundingClientRect().bottom,
            tableOverflow: scroller.scrollHeight - scroller.clientHeight,
            free: nav.getBoundingClientRect().top - table.getBoundingClientRect().bottom,
            row: table.querySelector("tbody tr:nth-child(2)")!.getBoundingClientRect().height,
            belowPagination: element.getBoundingClientRect().bottom - nav.getBoundingClientRect().bottom,
        };
    });
}

async function expectFittedGrid(page: Page) {
    await expect
        .poll(async () => {
            const layout = await measure(page);
            return {
                free: layout.free >= -0.5 && layout.free < layout.row,
                tableOverflow: layout.tableOverflow,
            };
        })
        .toEqual({ free: true, tableOverflow: 0 });
    const layout = await measure(page);
    expect(layout.gap).toBeCloseTo(24, 0);
    expect(layout.belowPagination).toBeCloseTo(16, 0);
    expect(await documentOverflow(page)).toEqual({ vertical: 0, horizontal: 0 });
}

function registroRequests(page: Page) {
    const requests: URL[] = [];
    page.on("request", request => {
        const url = new URL(request.url());
        if (url.pathname === "/api/stats/registros") requests.push(url);
    });
    return requests;
}

test.use({ storageState: storageStatePath("web-demo") });

for (const viewport of viewports) {
    test.describe(`at ${viewport.width}×${viewport.height}`, () => {
        test.use({ viewport });

        test("fills the remaining height with the exact number of server rows", async ({ page }) => {
            const requests = registroRequests(page);
            await page.goto("/registros");
            await waitForHydration(page);
            await expectFittedGrid(page);
            const rowCount = await rows(page).count();
            expect(Number(requests.at(-1)?.searchParams.get("pageSize") ?? 8)).toBe(rowCount);
        });
    });
}

test("keeps a numbered page's anchor across resize and only requests changed sizes", async ({ page }) => {
    await page.setViewportSize(viewports[2]);
    const requests = registroRequests(page);
    await page.goto("/registros");
    await waitForHydration(page);
    await expectFittedGrid(page);

    const nav = pagination(page);
    const pageTwo = nav.getByRole("link", { name: "2", exact: true });
    await pageTwo.click();
    await expect(pageTwo).toHaveAttribute("aria-current", "page");
    const initialSize = await rows(page).count();
    const anchor = (await rows(page).first().getByRole("link", { name: "Ver detalle" }).getAttribute("href"))!;
    const anchorLink = rows(page).locator(`a[href="${anchor}"]`).filter({ hasText: "Ver detalle" });
    const shareableUrl = page.url();
    expect(new URL(shareableUrl).searchParams.get("page")).toBe(String(Math.floor(initialSize / 8) + 1));

    const unchangedRequests = requests.length;
    const { free, row } = await measure(page);
    await page.setViewportSize({ ...viewports[2], height: viewports[2].height + (free + 2 < row ? 1 : -1) });
    await documentOverflow(page);
    expect(requests).toHaveLength(unchangedRequests);

    await page.setViewportSize(viewports[0]);
    await expect(rows(page)).not.toHaveCount(initialSize);
    await expectFittedGrid(page);
    await expect(anchorLink).toBeVisible();
    expect(page.url()).toBe(shareableUrl);

    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(rows(page)).toHaveCount(8);
    await expect(anchorLink).toBeVisible();
    expect((await documentOverflow(page)).vertical).toBeGreaterThan(0);
    expect((await documentOverflow(page)).horizontal).toBe(0);
    await expect(rows(page).first()).toHaveCSS("display", "grid");

    await page.setViewportSize(viewports[2]);
    await expect(rows(page)).toHaveCount(initialSize);
    await expect(rows(page).first().getByRole("link", { name: "Ver detalle" })).toHaveAttribute("href", anchor);
    await expectFittedGrid(page);
});

test.describe("with JavaScript disabled", () => {
    test.use({ javaScriptEnabled: false, viewport: viewports[0] });

    test("serves eight rows and follows numbered links and ellipsis in the server pagination", async ({ page }) => {
        await page.goto("/registros?page=2");
        await expect(rows(page)).toHaveCount(8);
        await expect(rows(page).last().getByRole("link", { name: "Ver detalle" })).toBeVisible();
        const nav = pagination(page);
        await expect(nav.getByRole("link", { name: "2", exact: true })).toHaveAttribute("aria-current", "page");
        await expect(nav.locator('li[aria-hidden="true"]')).toHaveText("…");
        await nav.getByRole("link", { name: "10", exact: true }).click();
        await expect(page).toHaveURL(/[?&]page=10(?:&|$)/);
        await expect(rows(page)).toHaveCount(6);
        await expect(nav.getByRole("link", { name: "10", exact: true })).toHaveAttribute("aria-current", "page");
        await expect(nav.locator('[aria-disabled="true"]')).toHaveText("Siguiente");
        await nav.getByRole("link", { name: "1", exact: true }).click();
        await expect(rows(page)).toHaveCount(8);
        await expect(nav.locator('[aria-disabled="true"]')).toHaveText("Anterior");
    });
});
