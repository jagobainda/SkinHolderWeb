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
        display: "text-[clamp(3rem,9vw,10rem)] leading-[0.85] tracking-[-0.06em]",
        hero: "text-[clamp(2.5rem,6vw,4.75rem)] leading-[0.9] tracking-[-0.055em]",
        default: "text-[clamp(1.75rem,3vw,2.75rem)] leading-none tracking-[-0.045em]",
    }[size];

    return (
        <div className={`border-t border-rule-strong py-5 ${className}`.trim()}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                <div className={`tnum inline-flex items-baseline gap-1.5 font-semibold text-ink ${valueClass}`}>
                    {approx && <ApproxIndicator reason={approxReason} />}
                    <span>{value}</span>
                </div>
                <span className="text-[12px] font-semibold tracking-[0.02em] text-muted uppercase">{label}</span>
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
