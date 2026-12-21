import type { MouseEvent, ReactNode } from "react";
import { copy } from "../../lib/copy.ts";
import type { PaginationSummary } from "../../lib/pagination.ts";

type PaginationMode =
    | { href: (page: number) => string; onPageChange?: (page: number) => void; disabled?: never }
    | { href?: never; onPageChange: (page: number) => void; disabled?: boolean };

type PaginationProps = PaginationMode & { label: string; pagination: PaginationSummary };

export function Pagination({ label, pagination, href, onPageChange, disabled }: PaginationProps) {
    const { page, totalPages, hasPrevious, hasNext, visiblePages } = pagination;
    if (totalPages <= 1) return null;

    function control(target: number, text: ReactNode, numbered = false, unavailable = false) {
        const current = numbered && target === page ? "page" : undefined;
        const className = `neu-press inline-flex min-h-11 items-center rounded-full text-[13px] no-underline ${
            numbered ? "tnum min-w-11 justify-center px-3" : "px-4"
        } ${current ? "font-bold" : "font-semibold text-ink"}`;

        if (href) {
            if (unavailable)
                return (
                    <span className={className} aria-disabled="true">
                        {text}
                    </span>
                );

            const navigate = (event: MouseEvent<HTMLAnchorElement>) => {
                if (
                    !onPageChange ||
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                ) {
                    return;
                }
                event.preventDefault();
                if (!current) onPageChange(target);
            };
            return (
                <a className={className} aria-current={current} href={href(target)} onClick={navigate}>
                    {text}
                </a>
            );
        }

        return (
            <button
                type="button"
                className={className}
                aria-current={current}
                aria-disabled={unavailable || undefined}
                disabled={disabled}
                onClick={() => {
                    if (!unavailable && !current) onPageChange(target);
                }}
            >
                {text}
            </button>
        );
    }

    return (
        <nav aria-label={label} className="mt-auto flex shrink-0 flex-wrap items-center justify-between gap-4 pt-2">
            <span role="status" className="tnum text-[12px] text-muted">
                {copy.registros.pageIndicator(page, totalPages)}
            </span>
            <ul className="m-0 flex list-none flex-wrap items-center gap-1 p-0">
                <li>{control(page - 1, copy.registros.previousPage, false, !hasPrevious)}</li>
                {visiblePages.map((entry, index) =>
                    entry === "ellipsis" ? (
                        <li key={`ellipsis-${index}`} aria-hidden="true">
                            <span className="inline-flex min-h-11 items-center px-2 text-[13px] text-muted">…</span>
                        </li>
                    ) : (
                        <li key={entry}>{control(entry, entry, true)}</li>
                    ),
                )}
                <li>{control(page + 1, copy.registros.nextPage, false, !hasNext)}</li>
            </ul>
        </nav>
    );
}
