import { describe, expect, it } from "vitest";
import { ClientApiError } from "../../../lib/client/api.ts";
import { copy } from "../../../lib/copy/index.ts";
import {
    abbreviateUserAgent,
    sessionDeviceLabel,
    splitServerError,
    toClientApiError,
    validateDeletePassword,
    validatePasswordChange,
} from "./account-data.ts";

const text = copy.account.password;
const strong = "una-contraseña-larga";

describe("validatePasswordChange", () => {
    it("accepts a valid change", () => {
        expect(
            validatePasswordChange({ currentPassword: "actual", newPassword: strong, confirmPassword: strong }),
        ).toEqual({});
    });

    it("reports empty fields with the Desktop messages", () => {
        expect(validatePasswordChange({ currentPassword: "", newPassword: "", confirmPassword: "" })).toEqual({
            currentPassword: text.currentEmpty,
            newPassword: text.nextEmpty,
        });
    });

    it("enforces the 15 to 128 character length", () => {
        const short = "corta";
        const long = "x".repeat(129);
        expect(
            validatePasswordChange({ currentPassword: "a", newPassword: short, confirmPassword: short }).newPassword,
        ).toBe(text.nextLength);
        expect(
            validatePasswordChange({ currentPassword: "a", newPassword: long, confirmPassword: long }).newPassword,
        ).toBe(text.nextLength);
        const max = "x".repeat(128);
        expect(validatePasswordChange({ currentPassword: "a", newPassword: max, confirmPassword: max })).toEqual({});
    });

    it("rejects a mismatched confirmation and a new password equal to the current one", () => {
        expect(
            validatePasswordChange({ currentPassword: "a", newPassword: strong, confirmPassword: strong + "!" }),
        ).toEqual({ confirmPassword: text.mismatch });
        expect(
            validatePasswordChange({ currentPassword: strong, newPassword: strong, confirmPassword: strong }),
        ).toEqual({ newPassword: text.sameAsCurrent });
    });
});

describe("validateDeletePassword", () => {
    it("requires the password", () => {
        expect(validateDeletePassword("")).toBe(copy.account.deletion.passwordEmpty);
        expect(validateDeletePassword("x")).toBeUndefined();
    });
});

describe("splitServerError", () => {
    const fields = ["currentPassword", "newPassword", "confirmPassword"] as const;

    it("puts an incorrect current password on its field", () => {
        const error = new ClientApiError(400, {
            code: "invalid_current_password",
            message: copy.errors.invalid_current_password,
        });
        expect(splitServerError(error, fields)).toEqual({
            fieldErrors: { currentPassword: copy.errors.invalid_current_password },
        });
    });

    it("keeps known validation fields and ignores the rest", () => {
        const error = new ClientApiError(400, {
            code: "validation_failed",
            message: copy.errors.validation_failed,
            fieldErrors: { newPassword: copy.errors.samePassword, body: "x" },
        });
        expect(splitServerError(error, fields)).toEqual({ fieldErrors: { newPassword: copy.errors.samePassword } });
    });

    it("falls back to a form error for rate limits and lockouts", () => {
        const message = `${copy.errors.locked_out} ${copy.errors.retryAfterMinutes(2)}`;
        const error = new ClientApiError(429, { code: "locked_out", message, retryAfterSeconds: 120 });
        expect(splitServerError(error, fields)).toEqual({ fieldErrors: {}, formError: message });
    });
});

describe("toClientApiError", () => {
    it("keeps API errors and maps anything else to unavailability", () => {
        const apiError = new ClientApiError(404, { code: "session_not_found", message: "x" });
        expect(toClientApiError(apiError)).toBe(apiError);
        expect(toClientApiError(new TypeError("boom"))).toMatchObject({
            status: 503,
            code: "api_unavailable",
            message: copy.errors.api_unavailable,
        });
    });
});

describe("session labels", () => {
    it("abbreviates browser user agents and previews unknown ones", () => {
        const chrome =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";
        expect(abbreviateUserAgent(chrome)).toBe("Chrome en Windows");
        expect(abbreviateUserAgent(null)).toBeNull();
        expect(abbreviateUserAgent("okhttp/4.12.0")).toBe("okhttp/4.12.0");
        expect(abbreviateUserAgent("x".repeat(60))).toBe("x".repeat(48) + "…");
    });

    it("names sessions without a device", () => {
        expect(sessionDeviceLabel({ deviceName: null })).toBe(copy.account.sessions.deviceNull);
        expect(sessionDeviceLabel({ deviceName: "Pixel 9" })).toBe("Pixel 9");
    });
});
