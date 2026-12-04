import { copy } from "../../lib/copy.ts";
import { Button } from "./Button.tsx";

export interface ErrorStateProps {
    title?: string;
    description?: string | null;
    onRetry?: () => void;
    retryLabel?: string;
    className?: string;
}

export function ErrorState({
    title = copy.common.errorDefaultTitle,
    description = copy.common.errorDefaultDescription,
    onRetry,
    retryLabel = copy.common.retry,
    className = "",
}: ErrorStateProps) {
    return (
        <div role="alert" className={`neu-inset-sm rounded-row px-6 py-6 ${className}`.trim()}>
            <p className="eyebrow m-0 inline-flex items-center gap-2 text-danger">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-danger" />
                {copy.common.errorLabel}
            </p>
            <p className="mt-1.5 mb-0 text-[17px] leading-snug font-semibold text-ink">{title}</p>
            {description && (
                <p className="mt-2 mb-0 max-w-prose text-[14px] leading-relaxed text-muted">{description}</p>
            )}
            {onRetry && (
                <div className="mt-5">
                    <Button variant="secondary" size="sm" onClick={onRetry}>
                        {retryLabel}
                    </Button>
                </div>
            )}
        </div>
    );
}
