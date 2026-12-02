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
        <div className="flex flex-col gap-2">
            <label htmlFor={selectId} className="eyebrow">
                {label}
            </label>
            <div className="relative">
                <select
                    id={selectId}
                    aria-invalid={error ? "true" : undefined}
                    aria-describedby={describedBy}
                    className={`neu-field min-h-12 w-full appearance-none py-2 pr-11 pl-5 text-[15px] font-medium text-ink ${className}`.trim()}
                    {...rest}
                >
                    {options.map(option => (
                        <option
                            key={option.value}
                            value={option.value}
                            disabled={option.disabled}
                            className="bg-paper text-ink"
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
                    className="pointer-events-none absolute top-1/2 right-5 -translate-y-1/2 text-ink"
                >
                    <path
                        d="M2 4L6 8L10 4"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                    />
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
