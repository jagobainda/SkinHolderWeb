import { PUBLIC_TURNSTILE_SITE_KEY } from "astro:env/client";
import { useEffect, useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { copy } from "../../../lib/copy.ts";
import { Button } from "../../ui/Button.tsx";
import { TextField } from "../../ui/TextField.tsx";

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

interface LoginErrorResponse {
    code?: string;
    message?: string;
    retryAfterSeconds?: number;
    fieldErrors?: Record<string, string>;
}

interface LoginSuccessResponse {
    redirectTo?: string;
}

export interface LoginFormProps {
    returnTo?: string;
}

const TURNSTILE_SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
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

export function LoginForm({ returnTo }: LoginFormProps) {
    const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
    const [turnstileState, setTurnstileState] = useState<"loading" | "ready" | "error">("loading");
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
    const [errorFocusRequest, setErrorFocusRequest] = useState(0);

    const submittingRef = useRef(false);
    const widgetContainerRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<string | null>(null);
    const errorRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let active = true;

        loadTurnstileScript()
            .then(api => {
                if (!active || !widgetContainerRef.current) return;
                const id = api.render(widgetContainerRef.current, {
                    sitekey: PUBLIC_TURNSTILE_SITE_KEY,
                    action: "login",
                    theme: "dark",
                    callback: token => {
                        if (!active) return;
                        setTurnstileToken(token);
                        setTurnstileState("ready");
                    },
                    "expired-callback": () => {
                        if (!active) return;
                        setTurnstileToken(null);
                        setFormError(copy.auth.turnstileExpired);
                    },
                    "error-callback": () => {
                        if (!active) return;
                        setTurnstileToken(null);
                        setTurnstileState("error");
                    },
                });
                widgetIdRef.current = id;
                setTurnstileState("ready");
            })
            .catch(() => {
                if (!active) return;
                setTurnstileState("error");
            });

        return () => {
            active = false;
            if (widgetIdRef.current && window.turnstile) {
                window.turnstile.remove(widgetIdRef.current);
                widgetIdRef.current = null;
            }
        };
    }, []);

    useEffect(() => {
        if (errorFocusRequest > 0) errorRef.current?.focus();
    }, [errorFocusRequest]);

    const focusError = () => setErrorFocusRequest(count => count + 1);

    const resetTurnstile = () => {
        setTurnstileToken(null);
        if (widgetIdRef.current && window.turnstile) {
            window.turnstile.reset(widgetIdRef.current);
        }
    };

    const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (submittingRef.current) return;

        const formData = new FormData(event.currentTarget);
        const trimmedUsername = String(formData.get("username") ?? "").trim();
        const password = String(formData.get("password") ?? "");
        const nextFieldErrors: { username?: string; password?: string } = {};

        if (trimmedUsername.length === 0) {
            nextFieldErrors.username = copy.auth.validationUsernameRequired;
        } else if (trimmedUsername.length > 30) {
            nextFieldErrors.username = copy.auth.validationUsernameLength;
        }

        if (password.length === 0) {
            nextFieldErrors.password = copy.auth.validationPasswordRequired;
        } else if (password.length > 128) {
            nextFieldErrors.password = copy.auth.validationPasswordLength;
        }

        if (nextFieldErrors.username || nextFieldErrors.password) {
            setFieldErrors(nextFieldErrors);
            setFormError(null);
            return;
        }

        if (!turnstileToken) {
            setFieldErrors({});
            setFormError(turnstileState === "error" ? copy.auth.turnstileUnavailable : copy.auth.turnstileRequired);
            focusError();
            return;
        }

        submittingRef.current = true;
        setSubmitting(true);
        setFieldErrors({});
        setFormError(null);

        try {
            const payload: {
                username: string;
                password: string;
                turnstileToken: string;
                returnTo?: string;
            } = {
                username: trimmedUsername,
                password,
                turnstileToken,
            };

            if (returnTo && returnTo !== "/") {
                payload.returnTo = returnTo;
            }

            const response = await fetch("/auth/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: JSON.stringify(payload),
            });

            if (response.ok) {
                const data = (await response.json().catch(() => ({}))) as LoginSuccessResponse;
                const destination =
                    typeof data.redirectTo === "string" && data.redirectTo.startsWith("/") ? data.redirectTo : "/";
                window.location.assign(destination);
                return;
            }

            const errorBody = (await response.json().catch(() => ({}))) as LoginErrorResponse;
            resetTurnstile();

            if (errorBody.fieldErrors) {
                setFieldErrors({
                    username: errorBody.fieldErrors.username,
                    password: errorBody.fieldErrors.password,
                });
            }

            setFormError(
                typeof errorBody.message === "string" && errorBody.message.trim().length > 0
                    ? errorBody.message
                    : copy.auth.unexpectedError,
            );
            focusError();
        } catch {
            resetTurnstile();
            setFormError(copy.auth.networkError);
            focusError();
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    return (
        <form method="post" onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
            {formError && (
                <div
                    ref={errorRef}
                    role="alert"
                    tabIndex={-1}
                    className="border-l-4 border-danger bg-surface px-4 py-3.5 focus:outline-2 focus:outline-(--color-accent)"
                >
                    <p className="m-0 text-[11px] font-bold tracking-[0.03em] text-danger uppercase">
                        {copy.common.errorLabel}
                    </p>
                    <p className="mt-1 mb-0 text-[14px] leading-snug font-medium text-ink">{formError}</p>
                </div>
            )}

            <TextField
                name="username"
                label={copy.auth.usernameLabel}
                error={fieldErrors.username}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={30}
                required
                disabled={submitting}
            />

            <TextField
                name="password"
                type="password"
                label={copy.auth.passwordLabel}
                error={fieldErrors.password}
                autoComplete="current-password"
                maxLength={128}
                required
                disabled={submitting}
            />

            <div className="flex flex-col gap-2">
                <span className="text-[12px] font-semibold tracking-[0.02em] text-muted uppercase">
                    {copy.auth.verificationLabel}
                </span>
                <div ref={widgetContainerRef} className="min-h-16" />
                {turnstileState === "loading" && (
                    <p role="status" className="m-0 text-[12px] text-muted">
                        {copy.auth.turnstileLoading}
                    </p>
                )}
                {turnstileState === "error" && (
                    <p role="alert" className="m-0 text-[13px] font-medium text-danger">
                        {copy.auth.turnstileUnavailable}
                    </p>
                )}
            </div>

            <div className="pt-2">
                <Button type="submit" variant="primary" fullWidth loading={submitting} disabled={submitting}>
                    {submitting ? copy.auth.submitting : copy.auth.submit}
                </Button>
            </div>
        </form>
    );
}
