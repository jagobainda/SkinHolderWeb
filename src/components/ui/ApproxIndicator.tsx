import { copy } from "../../lib/copy/index.ts";

export interface ApproxIndicatorProps {
    reason?: string;
    showText?: boolean;
    className?: string;
}

export function ApproxIndicator({
    reason = copy.common.approxLabel,
    showText = false,
    className = "",
}: ApproxIndicatorProps) {
    return (
        <span className={`inline-flex items-baseline gap-1 ${className}`.trim()}>
            <abbr title={reason} aria-label={reason} className="cursor-help font-bold text-muted no-underline">
                {copy.common.approxShort}
            </abbr>
            {showText ? (
                <span className="text-[12px] font-medium text-muted">{reason}</span>
            ) : (
                <span className="sr-only">{reason}</span>
            )}
        </span>
    );
}
