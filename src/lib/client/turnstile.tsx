import { PUBLIC_TURNSTILE_SITE_KEY } from "astro:env/client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { copy } from "../copy.ts";
import { TURNSTILE_ORIGIN } from "../csp.ts";

interface TurnstileRenderOptions {
    sitekey: string;
    action: string;
    theme: "dark" | "light" | "auto";
    callback: (token: string) => void;
    "expired-callback": () => void;
    "error-callback": () => void;
}

interface TurnstileApi {
    render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
    reset: (widgetId?: string) => void;
    remove: (widgetId?: string) => void;
}

declare global {
    interface Window {
        turnstile?: TurnstileApi;
    }
}

export type TurnstileAction = "login" | "change_password";
export type TurnstileStatus = "loading" | "ready" | "error";

const TURNSTILE_SCRIPT_SRC = `${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit`;
const TURNSTILE_SCRIPT_ID = "cf-turnstile-api";

function loadTurnstileScript(): Promise<TurnstileApi> {
    if (typeof window === "undefined") {
        return Promise.reject(new Error("Turnstile requires browser environment"));
    }
    if (window.turnstile) {
        return Promise.resolve(window.turnstile);
    }

    return new Promise((resolve, reject) => {
        const existing = document.getElementById(TURNSTILE_SCRIPT_ID);
        if (existing instanceof HTMLScriptElement) {
            if (window.turnstile) {
                resolve(window.turnstile);
                return;
            }
            existing.addEventListener(
                "load",
                () => {
                    if (window.turnstile) resolve(window.turnstile);
                    else reject(new Error("Turnstile API missing after load"));
                },
                { once: true },
            );
            existing.addEventListener("error", () => reject(new Error("Turnstile script failed")), { once: true });
            return;
        }

        const script = document.createElement("script");
        script.id = TURNSTILE_SCRIPT_ID;
        script.src = TURNSTILE_SCRIPT_SRC;
        script.async = true;
        script.addEventListener(
            "load",
            () => {
                if (window.turnstile) resolve(window.turnstile);
                else reject(new Error("Turnstile API missing after load"));
            },
            { once: true },
        );
        script.addEventListener("error", () => reject(new Error("Turnstile script failed")), { once: true });
        document.head.appendChild(script);
    });
}

export function useTurnstile(action: TurnstileAction, onExpired: () => void) {
    const [token, setToken] = useState<string | null>(null);
    const [status, setStatus] = useState<TurnstileStatus>("loading");
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<string | null>(null);
    const onExpiredRef = useRef(onExpired);

    useEffect(() => {
        onExpiredRef.current = onExpired;
    });

    useEffect(() => {
        let active = true;

        loadTurnstileScript()
            .then(api => {
                if (!active || !containerRef.current) return;
                widgetIdRef.current = api.render(containerRef.current, {
                    sitekey: PUBLIC_TURNSTILE_SITE_KEY,
                    action,
                    theme: "dark",
                    callback: next => {
                        if (!active) return;
                        setToken(next);
                        setStatus("ready");
                    },
                    "expired-callback": () => {
                        if (!active) return;
                        setToken(null);
                        onExpiredRef.current();
                    },
                    "error-callback": () => {
                        if (!active) return;
                        setToken(null);
                        setStatus("error");
                    },
                });
                setStatus("ready");
            })
            .catch(() => {
                if (active) setStatus("error");
            });

        return () => {
            active = false;
            if (widgetIdRef.current && window.turnstile) {
                window.turnstile.remove(widgetIdRef.current);
                widgetIdRef.current = null;
            }
        };
    }, [action]);

    function reset() {
        setToken(null);
        if (widgetIdRef.current && window.turnstile) {
            window.turnstile.reset(widgetIdRef.current);
        }
    }

    return { containerRef, token, status, reset };
}

export interface TurnstileFieldProps {
    containerRef: RefObject<HTMLDivElement | null>;
    status: TurnstileStatus;
}

export function TurnstileField({ containerRef, status }: TurnstileFieldProps) {
    return (
        <div className="flex flex-col gap-2">
            <span className="eyebrow">{copy.auth.verificationLabel}</span>
            <div ref={containerRef} className="min-h-16" />
            {status === "loading" && (
                <p role="status" className="m-0 text-[12px] text-muted">
                    {copy.auth.turnstileLoading}
                </p>
            )}
            {status === "error" && (
                <p role="alert" className="m-0 text-[13px] font-medium text-danger">
                    {copy.auth.turnstileUnavailable}
                </p>
            )}
        </div>
    );
}
