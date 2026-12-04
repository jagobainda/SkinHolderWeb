import { afterEach, expect, it, vi } from "vitest";
import { apiErrorResponse, isApiUnavailableError, readApiError } from "../../src/lib/api/errors";

afterEach(() => vi.restoreAllMocks());

it.each([
    [401, "invalid_credentials"],
    [429, "locked_out"],
    [429, "rate_limited"],
    [400, "turnstile_required"],
    [400, "turnstile_failed"],
    [503, "turnstile_unavailable"],
    [400, "invalid_current_password"],
    [400, "validation_failed"],
    [404, "session_not_found"],
    [401, "invalid_refresh_token"],
])("maps upstream HTTP %i with %s", async (status, code) => {
    const error = await readApiError(Response.json({ code, detail: "upstream private body" }, { status }));
    expect(error).toMatchObject({ status, code });
    expect(error.message).not.toContain("upstream private body");
});

it("localizes lockout and serializes Retry-After seconds", async () => {
    const error = await readApiError(
        Response.json({ code: "locked_out" }, { status: 429, headers: { "Retry-After": "121" } }),
    );
    const response = apiErrorResponse(error);
    expect(response.headers.get("Retry-After")).toBe("121");
    expect(await response.json()).toEqual({
        code: "locked_out",
        message: "Cuenta bloqueada temporalmente. Inténtalo de nuevo en 3 minutos.",
        retryAfterSeconds: 121,
    });
});

it("handles an HTTP-date and a bare 429", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-01T12:00:00Z"));
    const error = await readApiError(
        new Response(null, { status: 429, headers: { "Retry-After": "Tue, 01 Dec 2026 12:00:01 GMT" } }),
    );
    expect(error).toMatchObject({
        code: "rate_limited",
        retryAfterSeconds: 1,
        message: "Demasiados intentos. Inténtalo de nuevo en 1 minuto.",
    });
});

it.each([{ code: "validation_failed" }, {}])("localizes validation fields for %j", async body => {
    const error = await readApiError(
        Response.json({ ...body, errors: { From: ["English upstream"], internal: ["private"] } }, { status: 400 }),
    );
    const result = await apiErrorResponse(error).json();
    expect(result).toEqual({
        code: "validation_failed",
        message: "Los datos introducidos no son válidos.",
        fieldErrors: { from: "Introduce una fecha válida en formato AAAA-MM-DD." },
    });
});

it("maps the upstream new password rejection to the same-password message", async () => {
    const error = await readApiError(
        Response.json(
            {
                code: "validation_failed",
                errors: { newPassword: ["La nueva contraseña debe ser distinta de la actual."] },
            },
            { status: 400 },
        ),
    );
    expect((await apiErrorResponse(error).json()).fieldErrors).toEqual({
        newPassword: "La nueva contraseña debe ser distinta de la actual.",
    });
});

it("maps bare 404, Bearer challenge and upstream 5xx", async () => {
    expect(await readApiError(new Response("Usuario no encontrado.", { status: 404 }))).toMatchObject({
        code: "not_found",
        status: 404,
    });
    expect(
        await readApiError(new Response(null, { status: 401, headers: { "WWW-Authenticate": "Bearer" } })),
    ).toMatchObject({ code: "session_expired", status: 401 });
    const error = await readApiError(new Response("Connection information", { status: 502 }));
    expect(error).toMatchObject({ code: "api_unavailable", status: 503 });
    expect(isApiUnavailableError(error)).toBe(true);
    expect(error.message).not.toContain("Connection information");
});
