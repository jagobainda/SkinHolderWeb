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
        <div className="flex flex-col gap-2">
            <label htmlFor={inputId} className="eyebrow">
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
                className={`neu-field min-h-13 w-full px-5 py-2.5 text-[16px] font-medium text-ink caret-accent placeholder:text-muted ${className}`.trim()}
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
