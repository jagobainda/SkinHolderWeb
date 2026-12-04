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

    return (
        <div className={`mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 ${className}`.trim()}>
            <HeadingTag className="m-0 flex flex-col gap-1.5 text-[clamp(1.125rem,1.6vw,1.375rem)] leading-tight font-semibold text-ink">
                {number && (
                    <span className="eyebrow">
                        {number}
                        <span className="sr-only"> — </span>
                    </span>
                )}
                <span>{title}</span>
            </HeadingTag>
            {meta && <div className="tnum flex flex-wrap items-center gap-3 text-[13px] text-muted">{meta}</div>}
        </div>
    );
}
