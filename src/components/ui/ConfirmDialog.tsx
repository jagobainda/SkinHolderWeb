import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { restoreFocus } from "../../lib/client/focus.ts";
import { copy } from "../../lib/copy.ts";
import { prefersReducedMotion, subscribeReducedMotion } from "../../lib/motion/reduced-motion.ts";
import { Spring } from "../../lib/motion/spring.ts";
import { Button } from "./Button.tsx";

export interface ConfirmDialogProps {
    open: boolean;
    title: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: "default" | "danger";
    loading?: boolean;
    confirmDisabled?: boolean;
    onConfirm?: () => void;
    onClose: () => void;
    children?: ReactNode;
}

const CLOSED_OFFSET = 36;

export function ConfirmDialog({
    open,
    title,
    description,
    confirmLabel = copy.common.confirm,
    cancelLabel = copy.common.cancel,
    variant = "default",
    loading = false,
    confirmDisabled = false,
    onConfirm,
    onClose,
    children,
}: ConfirmDialogProps) {
    const titleId = useId();
    const descriptionId = useId();
    const dialogRef = useRef<HTMLDialogElement>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);
    const closingRef = useRef(false);
    const springRef = useRef<Spring | null>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        const render = (value: number) => {
            dialog.style.transform = value === 0 ? "" : `translateY(${value}px)`;
            if (value === 0) {
                dialog.style.removeProperty("--dialog-opacity");
            } else {
                dialog.style.setProperty("--dialog-opacity", String(Math.max(0, 1 - value / CLOSED_OFFSET)));
            }
        };

        const spring = new Spring(0, render, {
            damping: 1,
            frequency: 26,
            onRest: () => {
                if (closingRef.current && dialog.open) {
                    dialog.close();
                    render(0);
                    restoreFocus(previousFocusRef.current);
                    previousFocusRef.current = null;
                }
            },
        });
        springRef.current = spring;

        const unsubscribe = subscribeReducedMotion(reduced => {
            if (reduced) spring.finish();
        });

        const handleClose = () => {
            spring.stop();
            render(0);
        };

        dialog.addEventListener("close", handleClose);

        return () => {
            dialog.removeEventListener("close", handleClose);
            unsubscribe();
            spring.dispose();
            springRef.current = null;
        };
    }, []);

    useEffect(() => {
        const dialog = dialogRef.current;
        const spring = springRef.current;
        if (!dialog || !spring) return;

        if (open) {
            closingRef.current = false;
            if (!dialog.open) {
                const active = document.activeElement;
                previousFocusRef.current = active instanceof HTMLElement ? active : null;
                dialog.showModal();
                if (!prefersReducedMotion()) {
                    spring.jump(CLOSED_OFFSET);
                } else {
                    spring.jump(0);
                }
            }
            if (prefersReducedMotion()) {
                spring.target = 0;
                spring.finish();
            } else {
                spring.to(0);
            }
        } else if (dialog.open) {
            closingRef.current = true;
            if (prefersReducedMotion()) {
                spring.target = 0;
                spring.finish();
            } else {
                spring.to(CLOSED_OFFSET);
            }
        }
    }, [open]);

    const handleCancel = (event: React.SyntheticEvent<HTMLDialogElement>) => {
        event.preventDefault();
        if (!loading) onClose();
    };

    const handleBackdropClick = (event: React.MouseEvent<HTMLDialogElement>) => {
        if (event.target === dialogRef.current && !loading) {
            onClose();
        }
    };

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            onCancel={handleCancel}
            onClick={handleBackdropClick}
            className="m-auto max-h-[90dvh] w-[min(32rem,calc(100%-2rem))] overflow-y-auto"
        >
            <div className="p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        {variant === "danger" && (
                            <p className="eyebrow m-0 mb-1.5 text-danger">{copy.common.irreversibleAction}</p>
                        )}
                        <h2
                            id={titleId}
                            className="m-0 text-[22px] leading-tight font-semibold tracking-[-0.02em] text-ink"
                        >
                            {title}
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        aria-label={copy.common.close}
                        className="neu-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 text-ink"
                    >
                        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                            <path
                                d="M2 2L12 12M12 2L2 12"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                            />
                        </svg>
                    </button>
                </div>

                {description && (
                    <p id={descriptionId} className="mt-4 mb-0 text-[15px] leading-relaxed text-ink-soft">
                        {description}
                    </p>
                )}

                {children && <div className="mt-5">{children}</div>}

                <div className="mt-8 flex flex-wrap justify-end gap-4">
                    <Button variant="ghost" onClick={onClose} disabled={loading}>
                        {cancelLabel}
                    </Button>
                    {onConfirm && (
                        <Button
                            variant={variant === "danger" ? "danger" : "primary"}
                            onClick={onConfirm}
                            loading={loading}
                            disabled={confirmDisabled}
                        >
                            {confirmLabel}
                        </Button>
                    )}
                </div>
            </div>
        </dialog>
    );
}
