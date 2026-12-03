import { useEffect, useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { TurnstileField, useTurnstile } from "../../../lib/client/turnstile.tsx";
import { copy } from "../../../lib/copy.ts";
import { Button } from "../../ui/Button.tsx";
import { TextField } from "../../ui/TextField.tsx";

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

export function LoginForm({ returnTo }: LoginFormProps) {
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
    const [errorFocusRequest, setErrorFocusRequest] = useState(0);
    const turnstile = useTurnstile("login", () => setFormError(copy.auth.turnstileExpired));

    const submittingRef = useRef(false);
    const errorRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (errorFocusRequest > 0) errorRef.current?.focus();
    }, [errorFocusRequest]);

    const focusError = () => setErrorFocusRequest(count => count + 1);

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

        if (!turnstile.token) {
            setFieldErrors({});
            setFormError(turnstile.status === "error" ? copy.auth.turnstileUnavailable : copy.auth.turnstileRequired);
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
                turnstileToken: turnstile.token,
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
            turnstile.reset();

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
            turnstile.reset();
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
                <div ref={errorRef} role="alert" tabIndex={-1} className="neu-note neu-note-danger focus:outline-none">
                    <p className="eyebrow m-0 text-danger">{copy.common.errorLabel}</p>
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

            <TurnstileField containerRef={turnstile.containerRef} status={turnstile.status} />

            <div className="pt-2">
                <Button type="submit" variant="primary" fullWidth loading={submitting} disabled={submitting}>
                    {submitting ? copy.auth.submitting : copy.auth.submit}
                </Button>
            </div>
        </form>
    );
}
