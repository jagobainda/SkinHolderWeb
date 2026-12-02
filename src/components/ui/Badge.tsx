import type { ReactNode } from "react";

export type BadgeVariant = "neutral" | "accent" | "danger" | "positive" | "muted";

export interface BadgeProps {
    variant?: BadgeVariant;
    children: ReactNode;
    className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
    neutral: "text-ink",
    accent: "text-accent",
    danger: "text-danger",
    positive: "text-positive",
    muted: "text-muted",
};

export function Badge({ variant = "neutral", children, className = "" }: BadgeProps) {
    return (
        <span
            className={`tnum neu-inset-sm inline-grid min-h-7 min-w-10 place-items-center rounded-full px-2.5 text-[12px] leading-none font-bold ${VARIANT_CLASSES[variant]} ${className}`.trim()}
        >
            {children}
        </span>
    );
}
