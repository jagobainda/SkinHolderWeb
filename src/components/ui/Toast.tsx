import { useEffect, useRef } from "react";
import { copy } from "../../lib/copy.ts";
import { prefersReducedMotion, subscribeReducedMotion } from "../../lib/motion/reduced-motion.ts";
import { Spring } from "../../lib/motion/spring.ts";

export type ToastVariant = "info" | "success" | "error";

export interface ToastProps {
    message: string;
    variant?: ToastVariant;
    onDismiss?: () => void;
    className?: string;
}

const DOT_CLASSES: Record<ToastVariant, string> = {
    info: "bg-muted",
    success: "bg-accent",
    error: "bg-danger",
};

const LABEL_CLASSES: Record<ToastVariant, string> = {
    info: "text-muted",
    success: "text-accent",
    error: "text-danger",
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
            className={`neu-raised-sm flex items-start justify-between gap-4 rounded-row py-3.5 pr-3 pl-5 text-ink ${className}`.trim()}
        >
            <div className="flex items-start gap-3">
                <span aria-hidden="true" className={`mt-1 h-2 w-2 shrink-0 rounded-full ${DOT_CLASSES[variant]}`} />
                <div>
                    <p className={`eyebrow m-0 ${LABEL_CLASSES[variant]}`}>{copy.common.toastLabels[variant]}</p>
                    <p className="mt-1 mb-0 text-[14px] leading-snug font-medium text-ink">{message}</p>
                </div>
            </div>
            {onDismiss && (
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label={copy.common.close}
                    className="neu-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 text-ink"
                >
                    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                        <path d="M2 2L10 10M10 2L2 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                </button>
            )}
        </div>
    );
}
