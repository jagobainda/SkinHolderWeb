import { expect, test, type Locator, type Page } from "@playwright/test";
import { storageStatePath, submitLogin, waitForTurnstileToken } from "./support/auth.ts";
import { offlineBaseURL } from "./support/servers.ts";
import { dataPages, documentOverflow, sections, showLastItemsPage, waitForHydration } from "./support/pages.ts";

const forbiddenTexts = [
    "/ Cartera",
    "Acceso privado",
    "Importes en EUR · Hora de Madrid",
    "El registro de nuevas cuentas es privado.",
    "Último registro",
    "HTTP 404",
];

const fitPages = [
    ...sections.filter(section => section.fit).map(section => section.path),
    ...["1d", "7d", "30d", "90d", "1y"].map(period => `/movimientos?period=${period}&limit=10`),
    "/registros?page=10",
];

async function expectNoScroll(page: Page) {
    const overflow = await documentOverflow(page);
    expect(overflow.vertical, `vertical overflow on ${page.url()}`).toBeLessThanOrEqual(0);
    expect(overflow.horizontal, `horizontal overflow on ${page.url()}`).toBeLessThanOrEqual(0);
}

async function expectNoHorizontalScroll(page: Page) {
    const overflow = await documentOverflow(page);
    expect(overflow.horizontal, `horizontal overflow on ${page.url()}`).toBeLessThanOrEqual(0);
}

async function expectNavigation(navigation: Locator) {
    const links = navigation.getByRole("link");
    await expect(links).toHaveCount(sections.length);
    for (const [index, section] of sections.entries()) await expect(links.nth(index)).toHaveAccessibleName(section.nav);
}

async function expectCleanChrome(page: Page) {
    await expect(page.locator("footer")).toHaveCount(0);
    await expect(page.locator("h1")).toHaveCount(1);
    const text = await page.locator("body").innerText();
    for (const forbidden of forbiddenTexts) expect(text, `${forbidden} on ${page.url()}`).not.toContain(forbidden);
}

async function visitPublicPages(page: Page, check: (page: Page) => Promise<void>) {
    await page.goto("/login");
    await waitForTurnstileToken(page);
    await check(page);

    await page.goto("/login?status=session_expired");
    await submitLogin(page, "e2e-unknown-user", "not-the-right-password");
    await expect(page.getByRole("alert").filter({ hasText: "Usuario o contraseña incorrectos." })).toBeVisible();
    await check(page);

    expect((await page.goto("/no-existe"))?.status()).toBe(404);
    await check(page);

    expect((await page.goto("/500"))?.status()).toBe(500);
    await expect(page.locator("h1")).toHaveText("00 Incidencia");
    await check(page);
}

test.describe("at 1440 px", () => {
    test("shows the login breadcrumb inside the card above the form, after a separator", async ({ page }) => {
        await page.goto("/login");
        await expect(page.getByRole("banner")).toHaveCount(0);
        const card = page.locator("main .neu-card");
        const heading = card.locator("h1");
        const separator = card.locator("hr");
        await expect(heading).toHaveText("00 Acceso");
        await expect(separator).toHaveCount(1);
        const headingBox = (await heading.boundingBox())!;
        const separatorBox = (await separator.boundingBox())!;
        const usernameBox = (await card.getByRole("textbox", { name: /Usuario/ }).boundingBox())!;
        expect(headingBox.y + headingBox.height).toBeLessThan(separatorBox.y);
        expect(separatorBox.y + separatorBox.height).toBeLessThan(usernameBox.y);
        await expect(page.getByText("Verificación de seguridad", { exact: true })).toHaveCount(0);
    });

    test("fits the public pages without scroll", async ({ page }) => {
        await visitPublicPages(page, async current => {
            await expectNoScroll(current);
            await expectCleanChrome(current);
        });
    });

    for (const username of ["web-demo", "web-empty"] as const) {
        test.describe(username, () => {
            test.use({ storageState: storageStatePath(username) });

            test("fits the main pages, their largest states and the error pages without scroll", async ({ page }) => {
                for (const path of fitPages) {
                    await page.goto(path);
                    await waitForHydration(page);
                    await expectNoScroll(page);
                    await expectCleanChrome(page);
                }

                await page.goto("/items");
                await waitForHydration(page);
                await showLastItemsPage(page);
                await expectNoScroll(page);

                expect((await page.goto("/no-existe"))?.status()).toBe(404);
                await expect(page.locator("h1")).toHaveText("00 Ruta no encontrada");
                await expect(page.getByRole("banner").getByText("Usuario:")).toContainText(username);
                await expectNoScroll(page);
                await expectCleanChrome(page);

                expect((await page.goto(`${offlineBaseURL}/`))?.status()).toBe(503);
                await expect(page.locator("h1")).toHaveText("00 Incidencia");
                await expectNoScroll(page);
                await expectCleanChrome(page);
            });
        });
    }

    test.describe("signed in", () => {
        test.use({ storageState: storageStatePath("web-demo") });

        for (const section of sections) {
            test(`shows a single bar with the breadcrumb on ${section.name}`, async ({ page }) => {
                await page.goto(section.path);
                await waitForHydration(page);
                const banner = page.getByRole("banner");
                const breadcrumb = banner.locator("ol");

                await expect(page.locator("h1")).toHaveCount(1);
                await expect(breadcrumb.locator("h1")).toHaveText(section.nav);
                expect((await breadcrumb.locator("h1").boundingBox())!.width).toBeLessThanOrEqual(1);
                await expectNavigation(banner.getByRole("navigation"));

                const logo = breadcrumb.locator('a[href="/"] img');
                await expect(logo).toHaveAttribute("src", "/imgs/favicon/favicon.png");
                expect(await logo.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

                const parts = [
                    breadcrumb,
                    banner.getByRole("navigation"),
                    banner.getByText("Usuario:"),
                    banner.getByRole("button", { name: "Cerrar sesión" }),
                ];
                const centers: number[] = [];
                for (const part of parts) {
                    await expect(part).toBeVisible();
                    const box = (await part.boundingBox())!;
                    centers.push(box.y + box.height / 2);
                }
                expect(Math.max(...centers) - Math.min(...centers)).toBeLessThanOrEqual(1);
                expect((await banner.boundingBox())!.height).toBeLessThanOrEqual(72);

                await expectCleanChrome(page);
            });
        }

        for (const path of ["/evolucion", "/mercados"]) {
            test(`answers ${path} with the 404 page`, async ({ page }) => {
                expect((await page.goto(path))?.status()).toBe(404);
                await expect(page.locator("h1")).toHaveText("00 Ruta no encontrada");
            });
        }

        test("keeps the registros table free of horizontal overflow while hovering and scrolling", async ({ page }) => {
            await page.goto("/registros");
            await waitForHydration(page);
            const table = page.locator("main table");
            const links = table.getByRole("link", { name: "Ver detalle" });
            await expect(links.first()).toBeVisible();
            await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
            const containerOverflow = () =>
                table.evaluate(async element => {
                    const container = element.parentElement!;
                    await Promise.all(
                        container
                            .getAnimations({ subtree: true })
                            .map(animation => animation.finished.catch(() => null)),
                    );
                    return container.scrollWidth - container.clientWidth;
                });

            expect(await containerOverflow()).toBeLessThanOrEqual(0);
            for (const link of await links.all()) {
                await link.hover();
                await page.mouse.wheel(0, 120);
                expect(await containerOverflow()).toBeLessThanOrEqual(0);
            }
            await expectNoScroll(page);
        });
    });

    test("opens the request access dialog from the login", async ({ page }) => {
        await page.goto("/login");
        await waitForHydration(page);
        await expect(page.getByText("¿No tienes cuenta?")).toBeVisible();
        const trigger = page.getByRole("button", { name: "Solicitar acceso" });

        await trigger.focus();
        await page.keyboard.press("Enter");
        const dialog = page.getByRole("dialog", { name: "Solicitar acceso" });
        await expect(dialog).toBeVisible();
        await expect(dialog.locator(":focus")).toHaveCount(1);
        await expect(dialog).toContainText(
            "SkinHolder es una herramienta privada. Si quieres acceder, escribe a skinholder@jagoba.dev",
        );
        await expect(dialog.locator('a[href="mailto:skinholder@jagoba.dev"]')).toHaveText("skinholder@jagoba.dev");

        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
    });
});

test.describe("items width", () => {
    test.use({ storageState: storageStatePath("web-demo") });

    for (const [width, height] of [
        [768, 1024],
        [1024, 768],
        [1280, 800],
        [1920, 1080],
    ] as const) {
        test.describe(`at ${width} px`, () => {
            test.use({ viewport: { width, height } });

            test("fills the page margins with the header aligned and without horizontal scroll", async ({ page }) => {
                await page.goto("/items");
                await waitForHydration(page);
                await expectNoHorizontalScroll(page);

                const edges = await page.evaluate(() => {
                    const card = document.querySelector("main section.neu-card")!.getBoundingClientRect();
                    const header = document.querySelector("header .page-container")!;
                    const headerBox = header.getBoundingClientRect();
                    const headerStyle = getComputedStyle(header);
                    const table = document.querySelector("main table")!.parentElement!;
                    return {
                        left: card.left,
                        right: document.documentElement.clientWidth - card.right,
                        headerLeft: headerBox.left + parseFloat(headerStyle.paddingLeft) - card.left,
                        headerRight: headerBox.right - parseFloat(headerStyle.paddingRight) - card.right,
                        tableOverflow: table.scrollWidth - table.clientWidth,
                    };
                });
                const pageMargin = Math.min(88, Math.max(16, width * 0.04));
                expect(Math.abs(edges.left - pageMargin)).toBeLessThanOrEqual(1);
                expect(Math.abs(edges.right - pageMargin)).toBeLessThanOrEqual(1);
                expect(Math.abs(edges.headerLeft)).toBeLessThanOrEqual(1);
                expect(Math.abs(edges.headerRight)).toBeLessThanOrEqual(1);
                expect(edges.tableOverflow).toBeLessThanOrEqual(0);
            });
        });
    }
});

test.describe("at 390 px", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("keeps the public pages within the viewport width", async ({ page }) => {
        await visitPublicPages(page, expectNoHorizontalScroll);
    });

    for (const username of ["web-demo", "web-empty"] as const) {
        test.describe(username, () => {
            test.use({ storageState: storageStatePath(username) });

            test("keeps every page within the viewport width", async ({ page }) => {
                for (const path of [...dataPages.map(target => target.path), ...fitPages]) {
                    await page.goto(path);
                    await waitForHydration(page);
                    await expectNoHorizontalScroll(page);
                }

                await page.goto("/items");
                await waitForHydration(page);
                await showLastItemsPage(page);
                await expectNoHorizontalScroll(page);

                await page.goto("/no-existe");
                await expectNoHorizontalScroll(page);

                await page.goto(`${offlineBaseURL}/`);
                await expectNoHorizontalScroll(page);
            });
        });
    }

    test.describe("signed in", () => {
        test.use({ storageState: storageStatePath("web-demo") });

        test("operates the navigation menu with the keyboard and restores the focus", async ({ page }) => {
            await page.goto("/movimientos");
            await expect(page.getByRole("banner").getByRole("navigation")).toBeHidden();
            await expect(page.locator("h1")).toHaveText("03 Movimientos");
            expect((await page.locator("h1").boundingBox())!.width).toBeGreaterThan(1);
            const trigger = page.getByRole("button", { name: "Menú", exact: true });

            await trigger.focus();
            await page.keyboard.press("Enter");
            const menu = page.getByRole("dialog", { name: "Navegación" });
            await expect(menu).toBeVisible();
            await expect(trigger).toHaveAttribute("aria-expanded", "true");
            await expect(menu.getByRole("button", { name: "Cerrar menú" })).toBeFocused();
            await expect(menu).toContainText("Usuario: web-demo");
            await expectNavigation(menu.getByRole("navigation"));
            await expect(menu.getByRole("link", { name: "03 Movimientos" })).toHaveAttribute("aria-current", "page");

            await page.keyboard.press("Tab");
            await expect(menu.getByRole("link", { name: "01 Resumen" })).toBeFocused();
            await page.keyboard.press("Tab");
            await expect(menu.getByRole("link", { name: "02 Items" })).toBeFocused();

            await page.keyboard.press("Escape");
            await expect(menu).toBeHidden();
            await expect(trigger).toBeFocused();
            await expect(trigger).toHaveAttribute("aria-expanded", "false");
        });
    });
});
