import type { ReactNode } from "react";

export interface SectionHeaderProps {
    number?: string;
    title: string;
    meta?: ReactNode;
    as?: "h2" | "h3" | "div";
    className?: string;
}

export function SectionHeader({ number, title, meta, as = "h2", className = "" }: SectionHeaderProps) {
    const HeadingTag = as;
    const label = number ? `${number} — ${title}` : title;

    return (
        <div
            className={`mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t-2 border-rule-strong pt-2 ${className}`.trim()}
        >
            <HeadingTag className="m-0 text-[12px] leading-snug font-semibold tracking-[0.01em] text-ink">
                {label}
            </HeadingTag>
            {meta && <div className="tnum flex flex-wrap items-center gap-3 text-[12px] text-muted">{meta}</div>}
        </div>
    );
}
