import { useState, type SubmitEvent } from "react";
import { Button, SectionHeader, TextField, Toast } from "../../ui/index.ts";
import { fetchApi } from "../../../lib/client/api.ts";
import { TurnstileField, useTurnstile } from "../../../lib/client/turnstile.tsx";
import { copy } from "../../../lib/copy.ts";
import {
    splitServerError,
    toClientApiError,
    validatePasswordChange,
    type PasswordField,
    type PasswordForm,
} from "./account-data.ts";
import { useCooldown } from "./use-cooldown.ts";

const text = copy.account.password;
const EMPTY_FORM: PasswordForm = { currentPassword: "", newPassword: "", confirmPassword: "" };
const FIELDS: readonly PasswordField[] = ["currentPassword", "newPassword", "confirmPassword"];

export interface PasswordBlockProps {
    hydrated: boolean;
    onChanged: () => void;
}

export function PasswordBlock({ hydrated, onChanged }: PasswordBlockProps) {
    const [form, setForm] = useState<PasswordForm>(EMPTY_FORM);
    const [fieldErrors, setFieldErrors] = useState<Partial<PasswordForm>>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const { coolingDown, startCooldown } = useCooldown();
    const turnstile = useTurnstile("change_password", () => setFormError(copy.auth.turnstileExpired));

    function update(field: PasswordField, value: string) {
        setForm(current => ({ ...current, [field]: value }));
        setFieldErrors(current => ({ ...current, [field]: undefined }));
    }

    async function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting || coolingDown || !turnstile.token) return;
        setSuccess(false);
        setFormError(null);

        const errors = validatePasswordChange(form);
        setFieldErrors(errors);
        if (Object.keys(errors).length > 0) return;

        setSubmitting(true);
        try {
            await fetchApi<void>("/api/account/password", {
                method: "PUT",
                body: { ...form, turnstileToken: turnstile.token },
            });
            setForm(EMPTY_FORM);
            setSuccess(true);
            onChanged();
        } catch (error) {
            const apiError = toClientApiError(error);
            const split = splitServerError(apiError, FIELDS);
            setFieldErrors(split.fieldErrors);
            setFormError(split.formError ?? null);
            startCooldown(apiError.retryAfterSeconds);
        } finally {
            turnstile.reset();
            setSubmitting(false);
        }
    }

    const field = (name: PasswordField, label: string, autoComplete: string, hint?: string) => (
        <TextField
            type="password"
            name={name}
            label={label}
            autoComplete={autoComplete}
            value={form[name]}
            onChange={event => update(name, event.target.value)}
            error={fieldErrors[name]}
            hint={hint}
        />
    );

    return (
        <section className="neu-card">
            <SectionHeader number="03" title={text.title} />
            <div className="layout-grid">
                <form
                    method="post"
                    noValidate
                    onSubmit={event => void submit(event)}
                    className="col-span-12 lg:col-span-6"
                >
                    <fieldset disabled={!hydrated} className="m-0 flex flex-col gap-5 border-0 p-0">
                        <p className="neu-note neu-note-accent">{text.notice}</p>
                        {field("currentPassword", text.current, "current-password")}
                        {field("newPassword", text.next, "new-password", text.nextHint)}
                        {field("confirmPassword", text.confirm, "new-password")}
                        <TurnstileField containerRef={turnstile.containerRef} status={turnstile.status} />
                        {formError && (
                            <p role="alert" className="m-0 text-[14px] font-medium text-danger">
                                {formError}
                            </p>
                        )}
                        {success && (
                            <Toast message={text.success} variant="success" onDismiss={() => setSuccess(false)} />
                        )}
                        <div>
                            <Button type="submit" loading={submitting} disabled={coolingDown || !turnstile.token}>
                                {text.submit}
                            </Button>
                        </div>
                    </fieldset>
                </form>
            </div>
        </section>
    );
}
