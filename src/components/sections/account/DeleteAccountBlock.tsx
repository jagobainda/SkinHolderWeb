import { useState, type SubmitEvent } from "react";
import { Button, ConfirmDialog, SectionHeader, TextField } from "../../ui/index.ts";
import { fetchApi } from "../../../lib/client/api.ts";
import { copy } from "../../../lib/copy/index.ts";
import { splitServerError, toClientApiError, validateDeletePassword } from "./account-data.ts";
import { useCooldown } from "./use-cooldown.ts";

const text = copy.account.deletion;

export interface DeleteAccountBlockProps {
    hydrated: boolean;
}

export function DeleteAccountBlock({ hydrated }: DeleteAccountBlockProps) {
    const [open, setOpen] = useState(false);
    const [password, setPassword] = useState("");
    const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
    const [formError, setFormError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const { coolingDown, startCooldown } = useCooldown();

    function show() {
        setPassword("");
        setPasswordError(undefined);
        setFormError(null);
        setOpen(true);
    }

    async function confirm(event?: SubmitEvent<HTMLFormElement>) {
        event?.preventDefault();
        if (submitting || coolingDown) return;
        setFormError(null);
        const emptyError = validateDeletePassword(password);
        setPasswordError(emptyError);
        if (emptyError) return;

        setSubmitting(true);
        try {
            const { redirectTo } = await fetchApi<{ redirectTo: string }>("/api/account", {
                method: "DELETE",
                body: { currentPassword: password },
            });
            window.location.assign(redirectTo);
        } catch (error) {
            const apiError = toClientApiError(error);
            const split = splitServerError(apiError, ["currentPassword"]);
            setPasswordError(split.fieldErrors.currentPassword);
            setFormError(split.formError ?? null);
            startCooldown(apiError.retryAfterSeconds);
            setSubmitting(false);
        }
    }

    return (
        <section>
            <SectionHeader number="04" title={text.title} />
            <div className="swiss-grid">
                <div className="col-span-12 flex flex-col items-start gap-5 lg:col-span-6">
                    <p className="m-0 border-l-4 border-danger bg-surface px-4 py-3 text-[14px] leading-snug text-ink">
                        {text.warning}
                    </p>
                    <Button variant="danger" disabled={!hydrated} onClick={show}>
                        {text.open}
                    </Button>
                </div>
            </div>

            <ConfirmDialog
                open={open}
                title={text.dialogTitle}
                description={text.confirmQuestion}
                confirmLabel={text.confirm}
                variant="danger"
                loading={submitting}
                confirmDisabled={coolingDown}
                onConfirm={() => void confirm()}
                onClose={() => setOpen(false)}
            >
                <form method="post" noValidate onSubmit={event => void confirm(event)} className="flex flex-col gap-4">
                    <p className="m-0 text-[14px] leading-snug text-ink-soft">{text.warning}</p>
                    <TextField
                        type="password"
                        name="currentPassword"
                        label={text.password}
                        autoComplete="current-password"
                        value={password}
                        onChange={event => {
                            setPassword(event.target.value);
                            setPasswordError(undefined);
                        }}
                        error={passwordError}
                    />
                    {formError && (
                        <p role="alert" className="m-0 text-[14px] font-medium text-danger">
                            {formError}
                        </p>
                    )}
                </form>
            </ConfirmDialog>
        </section>
    );
}
