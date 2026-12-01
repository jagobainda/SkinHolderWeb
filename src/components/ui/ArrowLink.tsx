import type { AnchorHTMLAttributes, ReactNode } from "react";

export interface ArrowLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
    href: string;
    children: ReactNode;
    accent?: boolean;
}

export function ArrowLink({ href, children, accent = false, className = "", ...rest }: ArrowLinkProps) {
    const toneClass = accent ? "text-accent hover:text-ink" : "text-ink hover:text-accent";

    return (
        <a
            href={href}
            className={`arrow-link inline-flex min-h-11 items-center gap-2 text-[14px] font-semibold no-underline transition-colors ${toneClass} ${className}`.trim()}
            {...rest}
        >
            <span className="border-b-[1.5px] border-current pb-0.5">{children}</span>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="arrow-link-icon shrink-0">
                <path
                    d="M3 11L11 3M5 3H11V9"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="square"
                    fill="none"
                />
            </svg>
        </a>
    );
}
