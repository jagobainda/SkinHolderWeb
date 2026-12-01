import type { ReactNode } from "react";
import { copy } from "../../lib/copy.ts";

export interface EmptyStateProps {
    title?: string;
    description?: string | null;
    action?: ReactNode;
    className?: string;
}

export function EmptyState({
    title = copy.common.emptyDefaultTitle,
    description = copy.common.emptyDefaultDescription,
    action,
    className = "",
}: EmptyStateProps) {
    return (
        <div className={`border-t-2 border-b border-rule bg-surface px-5 py-8 ${className}`.trim()}>
            <p className="m-0 text-[17px] leading-snug font-semibold text-ink">{title}</p>
            {description && (
                <p className="mt-2 mb-0 max-w-prose text-[14px] leading-relaxed text-muted">{description}</p>
            )}
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}
