import type { AnchorHTMLAttributes, ReactNode } from "react";

export interface ArrowLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
    href: string;
    children: ReactNode;
    accent?: boolean;
    back?: boolean;
}

export function ArrowLink({ href, children, accent = false, back = false, className = "", ...rest }: ArrowLinkProps) {
    const toneClass = accent ? "text-accent hover:text-ink" : "text-ink hover:text-accent";
    const icon = (
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="arrow-link-icon shrink-0">
            <path
                d={back ? "M12 7H2M6 3L2 7L6 11" : "M3 11L11 3M5 3H11V9"}
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
            />
        </svg>
    );

    return (
        <a
            href={href}
            className={`arrow-link inline-flex min-h-11 items-center gap-2 text-[14px] font-semibold no-underline transition-colors ${back ? "arrow-link-back" : ""} ${toneClass} ${className}`.trim()}
            {...rest}
        >
            {back && icon}
            <span className="underline decoration-[1.5px] underline-offset-4">{children}</span>
            {!back && icon}
        </a>
    );
}
