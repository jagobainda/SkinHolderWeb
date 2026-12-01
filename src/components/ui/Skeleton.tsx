import { copy } from "../../lib/copy/index.ts";

export type SkeletonVariant = "text" | "kpi" | "row" | "chart" | "block";

export interface SkeletonProps {
    variant?: SkeletonVariant;
    label?: string;
    className?: string;
}

const VARIANT_CLASSES: Record<SkeletonVariant, string> = {
    text: "h-4 w-full",
    kpi: "h-12 w-48",
    row: "h-11 w-full",
    chart: "h-64 w-full",
    block: "h-28 w-full",
};

export function Skeleton({ variant = "text", label = copy.common.loading, className = "" }: SkeletonProps) {
    return (
        <div role="status" aria-live="polite" className="w-full">
            <div
                aria-hidden="true"
                className={`skeleton-block rounded-none ${VARIANT_CLASSES[variant]} ${className}`.trim()}
            />
            <span className="sr-only">{label}</span>
        </div>
    );
}
