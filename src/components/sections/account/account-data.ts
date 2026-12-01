import type { AuthSessionDto } from "../../../lib/api/types.ts";
import { deriveDeviceName } from "../../../lib/auth/device-name.ts";
import { ClientApiError } from "../../../lib/client/api.ts";
import { copy } from "../../../lib/copy/index.ts";

export type PasswordField = "currentPassword" | "newPassword" | "confirmPassword";
export type PasswordForm = Record<PasswordField, string>;

const text = copy.account.password;
const UNKNOWN_BROWSER = deriveDeviceName(null);
const USER_AGENT_PREVIEW_LENGTH = 48;

export function validatePasswordChange({
    currentPassword,
    newPassword,
    confirmPassword,
}: PasswordForm): Partial<PasswordForm> {
    const errors: Partial<PasswordForm> = {};
    if (!currentPassword) errors.currentPassword = text.currentEmpty;
    if (!newPassword) errors.newPassword = text.nextEmpty;
    else if (newPassword.length < 15 || newPassword.length > 128) errors.newPassword = text.nextLength;
    if (newPassword !== confirmPassword) errors.confirmPassword = text.mismatch;
    if (!errors.newPassword && currentPassword && currentPassword === newPassword) {
        errors.newPassword = text.sameAsCurrent;
    }
    return errors;
}

export function validateDeletePassword(password: string): string | undefined {
    return password ? undefined : copy.account.deletion.passwordEmpty;
}

export function splitServerError<F extends string>(
    error: ClientApiError,
    fields: readonly F[],
): { fieldErrors: Partial<Record<F, string>>; formError?: string } {
    const reported =
        error.code === "invalid_current_password" ? { currentPassword: error.message } : (error.fieldErrors ?? {});
    const fieldErrors = Object.fromEntries(
        Object.entries(reported).filter(([field]) => fields.includes(field as F)),
    ) as Partial<Record<F, string>>;
    return Object.keys(fieldErrors).length > 0 ? { fieldErrors } : { fieldErrors, formError: error.message };
}

export function abbreviateUserAgent(userAgent: string | null): string | null {
    if (!userAgent) return null;
    const derived = deriveDeviceName(userAgent);
    if (derived !== UNKNOWN_BROWSER) return derived;
    return userAgent.length > USER_AGENT_PREVIEW_LENGTH
        ? userAgent.slice(0, USER_AGENT_PREVIEW_LENGTH) + "…"
        : userAgent;
}

export function sessionDeviceLabel(session: Pick<AuthSessionDto, "deviceName">): string {
    return session.deviceName ?? copy.account.sessions.deviceNull;
}

export function toClientApiError(error: unknown): ClientApiError {
    return error instanceof ClientApiError
        ? error
        : new ClientApiError(503, { code: "api_unavailable", message: copy.errors.api_unavailable });
}
