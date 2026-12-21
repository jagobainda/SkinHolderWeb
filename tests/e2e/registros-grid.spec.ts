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
    const mappedPageUrl = page.url();
    expect(new URL(mappedPageUrl).searchParams.get("page")).toBe(String(Math.floor(initialSize / 8) + 1));

    const unchangedRequests = requests.length;
    const { free, row } = await measure(page);
    const nudgedHeight = viewports[2].height + (free + 2 < row ? 1 : -1);
    await page.setViewportSize({ ...viewports[2], height: nudgedHeight });
    await expect.poll(() => page.evaluate(() => window.innerHeight)).toBe(nudgedHeight);
    await expectFittedGrid(page);
    const lateRequest = await page
        .waitForRequest(request => new URL(request.url()).pathname === "/api/stats/registros", { timeout: 300 })
        .then(
            () => true,
            () => false,
        );
    expect(lateRequest).toBe(false);
    expect(requests).toHaveLength(unchangedRequests);

    await page.setViewportSize(viewports[0]);
    await expect(rows(page)).not.toHaveCount(initialSize);
    await expectFittedGrid(page);
    await expect(anchorLink).toBeVisible();
    expect(page.url()).toBe(mappedPageUrl);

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

test("cancels an earlier resize request and keeps the latest viewport row count", async ({ page }) => {
    await page.setViewportSize(viewports[2]);
    await page.goto("/registros");
    await waitForHydration(page);
    await expectFittedGrid(page);
    const initialSize = await rows(page).count();

    const interceptedSizes: number[] = [];
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>(resolve => {
        releaseFirst = resolve;
    });

    await page.route("**/api/stats/registros*", async route => {
        const pageSize = Number(new URL(route.request().url()).searchParams.get("pageSize"));
        interceptedSizes.push(pageSize);

        if (interceptedSizes.length === 1) {
            await firstGate;
            return;
        }

        await route.continue();
    });

    try {
        await page.setViewportSize(viewports[0]);
        await expect.poll(() => interceptedSizes.length, { message: "expected first resize request" }).toBe(1);
        const firstSize = interceptedSizes[0];
        expect(firstSize).not.toBe(initialSize);

        const firstFailed = page.waitForEvent(
            "requestfailed",
            request =>
                new URL(request.url()).pathname === "/api/stats/registros" &&
                Number(new URL(request.url()).searchParams.get("pageSize")) === firstSize,
        );

        await page.setViewportSize(viewports[1]);
        const failedRequest = await firstFailed;
        expect(failedRequest.failure()?.errorText).toMatch(/abort|cancel/i);

        await expect.poll(() => interceptedSizes.length, { message: "expected second resize request" }).toBe(2);
        const secondSize = interceptedSizes[1];
        expect(secondSize).not.toBe(firstSize);
        expect(secondSize).not.toBe(initialSize);

        await expect(rows(page)).toHaveCount(secondSize);
        await expect(page.locator("main [aria-busy=true]")).toHaveCount(0);
        await expectFittedGrid(page);
    } finally {
        releaseFirst();
        await page.unrouteAll({ behavior: "ignoreErrors" });
    }
});

test("recovers from an out-of-range page with a single client request", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/registros?page=999");
    await waitForHydration(page);

    const firstPageLink = page.getByRole("link", { name: "Ir a la primera página" });
    await expect(firstPageLink).toHaveAttribute("href", /[?&]page=1(?:&|$)/);

    const requests = registroRequests(page);
    const documentRequests: string[] = [];
    let loadCount = 0;
    page.on("request", request => {
        if (request.isNavigationRequest()) documentRequests.push(request.url());
    });
    page.on("load", () => {
        loadCount += 1;
    });

    const response = page.waitForResponse(
        candidate => new URL(candidate.url()).pathname === "/api/stats/registros" && candidate.status() === 200,
    );
    await firstPageLink.click();
    await response;

    await expect(rows(page)).toHaveCount(8);
    await expect(rows(page).first().getByRole("link", { name: "Ver detalle" })).toBeVisible();
    await expect(page.locator("main [aria-busy=true]")).toHaveCount(0);
    expect(new URL(page.url()).searchParams.get("page")).toBe("1");
    expect(documentRequests).toEqual([]);
    expect(loadCount).toBe(0);
    expect(requests).toHaveLength(1);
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
