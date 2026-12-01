export interface NavItem {
    readonly number: string;
    readonly href: string;
    readonly label: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
    { number: "01", href: "/", label: "Resumen" },
    { number: "02", href: "/evolucion", label: "Evolución" },
    { number: "03", href: "/mercados", label: "Mercados" },
    { number: "04", href: "/items", label: "Items" },
    { number: "05", href: "/movimientos", label: "Movimientos" },
    { number: "06", href: "/composicion", label: "Composición" },
    { number: "07", href: "/registros", label: "Registros" },
    { number: "08", href: "/actividad", label: "Actividad" },
    { number: "09", href: "/cuenta", label: "Cuenta" },
] as const;
