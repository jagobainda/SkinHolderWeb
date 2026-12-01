import type { ReactNode } from "react";

export type BadgeVariant = "neutral" | "accent" | "danger" | "positive" | "muted";

export interface BadgeProps {
    variant?: BadgeVariant;
    children: ReactNode;
    className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
    neutral: "bg-ink text-paper",
    accent: "bg-accent text-on-accent",
    danger: "bg-danger text-on-accent",
    positive: "bg-positive text-on-accent",
    muted: "bg-surface text-ink border border-rule",
};

export function Badge({ variant = "neutral", children, className = "" }: BadgeProps) {
    return (
        <span
            className={`tnum inline-grid min-h-6 min-w-10 place-items-center rounded-none px-1.5 text-[12px] leading-none font-bold ${VARIANT_CLASSES[variant]} ${className}`.trim()}
        >
            {children}
        </span>
    );
}
