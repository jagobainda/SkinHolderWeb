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
    primary: "neu-press text-accent font-bold",
    secondary: "neu-press text-ink font-semibold",
    ghost: "neu-press text-muted font-semibold hover:text-ink",
    danger: "neu-press text-danger font-bold",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
    sm: "min-h-11 px-4 text-[13px]",
    md: "min-h-12 px-6 py-2.5 text-[15px]",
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
            className={`inline-flex items-center justify-center gap-2 rounded-control border-0 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${widthClass} ${className}`.trim()}
            {...rest}
        >
            {children}
        </button>
    );
}
