import { copy } from "./copy";

export interface NavItem {
    readonly number: string;
    readonly href: string;
    readonly label: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
    { number: "01", href: "/", label: copy.nav.sections.summary },
    { number: "02", href: "/evolucion", label: copy.nav.sections.evolution },
    { number: "03", href: "/mercados", label: copy.nav.sections.markets },
    { number: "04", href: "/items", label: copy.nav.sections.items },
    { number: "05", href: "/movimientos", label: copy.nav.sections.movers },
    { number: "06", href: "/composicion", label: copy.nav.sections.composition },
    { number: "07", href: "/registros", label: copy.nav.sections.registros },
    { number: "08", href: "/actividad", label: copy.nav.sections.activity },
    { number: "09", href: "/cuenta", label: copy.nav.sections.account },
] as const;
