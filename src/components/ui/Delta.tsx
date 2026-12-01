import { copy } from "../../lib/copy/index.ts";
import { formatSignedMoney, formatSignedPoints } from "../../lib/format.ts";

export interface DeltaProps {
    value: number | null | undefined;
    kind?: "points" | "money";
    nullReason?: string;
    invertColor?: boolean;
    className?: string;
}

export function Delta({
    value,
    kind = "points",
    nullReason = copy.common.nullFallback,
    invertColor = false,
    className = "",
}: DeltaProps) {
    if (value === null || value === undefined || !Number.isFinite(value)) {
        return (
            <span className={`tnum inline-flex items-baseline text-muted ${className}`.trim()} title={nullReason}>
                <span aria-hidden="true">—</span>
                <span className="sr-only">{nullReason}</span>
            </span>
        );
    }

    const rounded = Number(value.toFixed(2));
    const direction = rounded > 0 ? "up" : rounded < 0 ? "down" : "neutral";
    const formatted = kind === "money" ? formatSignedMoney(value) : formatSignedPoints(value);

    const toneClass =
        direction === "neutral"
            ? "text-muted"
            : (direction === "up") !== invertColor
              ? "text-positive"
              : "text-negative";

    const directionText =
        direction === "up"
            ? copy.common.deltaUp
            : direction === "down"
              ? copy.common.deltaDown
              : copy.common.deltaNeutral;

    return (
        <span
            className={`tnum inline-flex items-center gap-1 font-semibold ${toneClass} ${className}`.trim()}
            data-numeric="true"
        >
            {direction === "up" && (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
                    <path d="M5 1.5L9 8H1L5 1.5Z" fill="currentColor" />
                </svg>
            )}
            {direction === "down" && (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
                    <path d="M5 8.5L1 2H9L5 8.5Z" fill="currentColor" />
                </svg>
            )}
            {direction === "neutral" && (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
                    <line x1="1" y1="5" x2="9" y2="5" stroke="currentColor" strokeWidth="1.8" />
                </svg>
            )}
            <span className="sr-only">{directionText}: </span>
            <span>{formatted}</span>
        </span>
    );
}
