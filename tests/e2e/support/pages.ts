import { expect, type Page } from "@playwright/test";

export const sections = [
    { name: "resumen", path: "/", nav: "01 Resumen" },
    { name: "evolucion", path: "/evolucion", nav: "02 Evolución" },
    { name: "mercados", path: "/mercados", nav: "03 Mercados" },
    { name: "items", path: "/items", nav: "04 Items" },
    { name: "movimientos", path: "/movimientos", nav: "05 Movimientos" },
    { name: "composicion", path: "/composicion", nav: "06 Composición" },
    { name: "registros", path: "/registros", nav: "07 Registros" },
    { name: "actividad", path: "/actividad", nav: "08 Actividad" },
    { name: "cuenta", path: "/cuenta", nav: "09 Cuenta" },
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
