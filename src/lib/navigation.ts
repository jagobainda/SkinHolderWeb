import { copy } from "./copy";

export interface NavItem {
    readonly number: string;
    readonly href: string;
    readonly label: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
    { number: "01", href: "/", label: copy.nav.sections.summary },
    { number: "02", href: "/items", label: copy.nav.sections.items },
    { number: "03", href: "/movimientos", label: copy.nav.sections.movers },
    { number: "04", href: "/composicion", label: copy.nav.sections.composition },
    { number: "05", href: "/registros", label: copy.nav.sections.registros },
    { number: "06", href: "/actividad", label: copy.nav.sections.activity },
    { number: "07", href: "/cuenta", label: copy.nav.sections.account },
] as const;
