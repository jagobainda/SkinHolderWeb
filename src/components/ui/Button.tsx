import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    fullWidth?: boolean;
    children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
    primary:
        "bg-accent text-on-accent border border-accent hover:bg-accent-strong hover:border-accent-strong hover:text-on-accent disabled:opacity-50",
    secondary: "bg-surface text-ink border border-rule-strong hover:bg-paper disabled:opacity-50",
    ghost: "bg-transparent text-ink border border-rule hover:border-rule-strong hover:bg-surface disabled:opacity-50",
    danger: "bg-danger-strong text-on-danger border border-danger-strong hover:bg-danger hover:border-danger hover:text-on-accent disabled:opacity-50",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
    sm: "min-h-11 px-3.5 text-[13px]",
    md: "min-h-11 px-5 py-2.5 text-[14px]",
};

export function Button({
    variant = "primary",
    size = "md",
    loading = false,
    fullWidth = false,
    type = "button",
    disabled,
    className = "",
    children,
    ...rest
}: ButtonProps) {
    const isDisabled = Boolean(disabled || loading);
    const widthClass = fullWidth ? "w-full" : "";

    return (
        <button
            type={type}
            disabled={isDisabled}
            aria-busy={loading || undefined}
            className={`inline-flex items-center justify-center gap-2 rounded-none font-semibold tracking-[-0.01em] transition-colors ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${widthClass} ${className}`.trim()}
            {...rest}
        >
            {children}
        </button>
    );
}
