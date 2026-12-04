import type { ReactNode } from "react";
import { ApproxIndicator } from "./ApproxIndicator.tsx";

export interface KpiProps {
    label: string;
    value: ReactNode;
    delta?: ReactNode;
    note?: ReactNode;
    approx?: boolean;
    approxReason?: string;
    size?: "default" | "hero" | "display";
    className?: string;
}

export function Kpi({
    label,
    value,
    delta,
    note,
    approx = false,
    approxReason,
    size = "default",
    className = "",
}: KpiProps) {
    const valueClass = {
        display: "text-[clamp(2.75rem,7vw,6.25rem)] leading-[0.95] font-light tracking-[-0.04em]",
        hero: "text-[clamp(2.25rem,4.5vw,3.75rem)] leading-none font-normal tracking-[-0.035em]",
        default: "text-[clamp(1.625rem,2.4vw,2.25rem)] leading-none font-medium tracking-[-0.03em]",
    }[size];

    return (
        <div className={`neu-inset-sm rounded-row px-5 py-5 sm:px-6 ${className}`.trim()}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                <div className={`tnum inline-flex items-baseline gap-1.5 text-ink ${valueClass}`}>
                    {approx && <ApproxIndicator reason={approxReason} />}
                    <span>{value}</span>
                </div>
                <span className="eyebrow">{label}</span>
            </div>
            {(delta || note) && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px]">
                    {delta && <div>{delta}</div>}
                    {note && <div className="text-[12px] text-muted">{note}</div>}
                </div>
            )}
        </div>
    );
}
