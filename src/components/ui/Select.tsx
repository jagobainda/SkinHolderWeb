import { useId } from "react";
import type { SelectHTMLAttributes } from "react";

export interface SelectOption {
    value: string;
    label: string;
    disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> {
    label: string;
    options: readonly SelectOption[];
    error?: string;
    hint?: string;
}

export function Select({ label, options, error, hint, id, className = "", ...rest }: SelectProps) {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const errorId = error ? `${selectId}-error` : undefined;
    const hintId = hint ? `${selectId}-hint` : undefined;
    const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={selectId} className="text-[12px] font-semibold tracking-[0.02em] text-muted uppercase">
                {label}
            </label>
            <div className="relative">
                <select
                    id={selectId}
                    aria-invalid={error ? "true" : undefined}
                    aria-describedby={describedBy}
                    className={`min-h-11 w-full appearance-none rounded-none border-0 border-b-[1.5px] bg-paper py-2 pr-8 text-[15px] font-medium text-ink transition-colors focus:border-b-[3px] focus:outline-none ${
                        error ? "border-danger focus:border-danger" : "border-rule-strong focus:border-accent"
                    } ${className}`.trim()}
                    {...rest}
                >
                    {options.map(option => (
                        <option
                            key={option.value}
                            value={option.value}
                            disabled={option.disabled}
                            className="bg-surface text-ink"
                        >
                            {option.label}
                        </option>
                    ))}
                </select>
                <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-ink"
                >
                    <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.8" fill="none" />
                </svg>
            </div>
            {hint && (
                <p id={hintId} className="m-0 text-[12px] leading-snug text-muted">
                    {hint}
                </p>
            )}
            {error && (
                <p id={errorId} role="alert" className="m-0 text-[13px] leading-snug font-medium text-danger">
                    {error}
                </p>
            )}
        </div>
    );
}
