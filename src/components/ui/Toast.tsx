import { useEffect, useRef } from "react";
import { copy } from "../../lib/copy/index.ts";
import { prefersReducedMotion, subscribeReducedMotion } from "../../lib/motion/reduced-motion.ts";
import { Spring } from "../../lib/motion/spring.ts";

export type ToastVariant = "info" | "success" | "error";

export interface ToastProps {
    message: string;
    variant?: ToastVariant;
    onDismiss?: () => void;
    className?: string;
}

const VARIANT_CLASSES: Record<ToastVariant, string> = {
    info: "border-l-(--color-rule-strong) text-ink",
    success: "border-l-(--color-accent) text-ink",
    error: "border-l-(--color-danger) text-ink",
};

const LABEL_CLASSES: Record<ToastVariant, string> = {
    info: "text-muted",
    success: "text-accent",
    error: "text-danger",
};

const LABEL_TEXT: Record<ToastVariant, string> = {
    info: "Aviso",
    success: "Correcto",
    error: "Error",
};

export function Toast({ message, variant = "info", onDismiss, className = "" }: ToastProps) {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const node = containerRef.current;
        if (!node || prefersReducedMotion()) return;

        const spring = new Spring(
            16,
            value => {
                node.style.transform = value === 0 ? "" : `translateY(${value}px)`;
            },
            { damping: 1, frequency: 28 },
        );

        spring.to(0);

        const unsubscribe = subscribeReducedMotion(reduced => {
            if (reduced) spring.finish();
        });

        return () => {
            unsubscribe();
            spring.dispose();
            node.style.transform = "";
        };
    }, [message]);

    const role = variant === "error" ? "alert" : "status";
    const live = variant === "error" ? "assertive" : "polite";

    return (
        <div
            ref={containerRef}
            role={role}
            aria-live={live}
            className={`flex items-start justify-between gap-4 border border-l-4 border-rule bg-surface px-4 py-3.5 ${VARIANT_CLASSES[variant]} ${className}`.trim()}
        >
            <div>
                <p className={`m-0 text-[11px] font-bold tracking-[0.03em] uppercase ${LABEL_CLASSES[variant]}`}>
                    {LABEL_TEXT[variant]}
                </p>
                <p className="mt-0.5 mb-0 text-[14px] leading-snug font-medium text-ink">{message}</p>
            </div>
            {onDismiss && (
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label={copy.common.close}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center border-0 bg-transparent text-muted hover:text-ink"
                >
                    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                        <path d="M2 2L10 10M10 2L2 10" stroke="currentColor" strokeWidth="1.8" />
                    </svg>
                </button>
            )}
        </div>
    );
}
