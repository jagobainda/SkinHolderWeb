import { expect, type Page } from "@playwright/test";

export const sections = [
    { name: "resumen", path: "/", nav: "01 Resumen", fit: true },
    { name: "items", path: "/items", nav: "02 Items", fit: true },
    { name: "movimientos", path: "/movimientos", nav: "03 Movimientos", fit: true },
    { name: "composicion", path: "/composicion", nav: "04 Composición", fit: false },
    { name: "registros", path: "/registros", nav: "05 Registros", fit: true },
    { name: "actividad", path: "/actividad", nav: "06 Actividad", fit: false },
    { name: "cuenta", path: "/cuenta", nav: "07 Cuenta", fit: false },
] as const;

export const details = [
    { name: "item-detalle", path: "/items/1" },
    { name: "registro-detalle", path: "/registros/78" },
] as const;

export const dataPages = [...sections, ...details];

export const viewports = [
    { name: "1440", width: 1440, height: 900 },
    { name: "390", width: 390, height: 844 },
] as const;

export function collectPageErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on("console", message => {
        if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", error => errors.push(error.message));
    return errors;
}

export function filterGroup(page: Page, group: string) {
    return page.getByRole("region", { name: "Filtros" }).getByRole("group", { name: group });
}

export async function waitForHydration(page: Page) {
    await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
}

export async function showLastItemsPage(page: Page) {
    const next = page.getByRole("navigation", { name: "Posiciones en cartera" }).getByRole("button", {
        name: "Siguiente",
    });
    if ((await next.count()) === 0) return;
    await expect(next).toBeEnabled();
    while (await next.isEnabled()) await next.click();
}

export function documentOverflow(page: Page) {
    return page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return {
            vertical: document.documentElement.scrollHeight - window.innerHeight,
            horizontal: document.documentElement.scrollWidth - window.innerWidth,
        };
    });
}
