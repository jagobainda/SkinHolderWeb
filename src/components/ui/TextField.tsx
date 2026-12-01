import { forwardRef, useId } from "react";
import type { InputHTMLAttributes } from "react";

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
    label: string;
    error?: string;
    hint?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
    { label, error, hint, id, className = "", required, ...rest },
    ref,
) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = error ? `${inputId}-error` : undefined;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={inputId} className="text-[12px] font-semibold tracking-[0.02em] text-muted uppercase">
                {label}
                {required && (
                    <span aria-hidden="true" className="ml-1 text-accent">
                        *
                    </span>
                )}
            </label>
            <input
                ref={ref}
                id={inputId}
                required={required}
                aria-invalid={error ? "true" : undefined}
                aria-describedby={describedBy}
                className={`min-h-11 w-full rounded-none border-0 border-b-[1.5px] bg-transparent py-2 text-[16px] font-medium text-ink transition-colors placeholder:text-muted focus:border-b-[3px] focus:outline-none ${
                    error ? "border-danger focus:border-danger" : "border-rule-strong focus:border-accent"
                } ${className}`.trim()}
                {...rest}
            />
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
});
