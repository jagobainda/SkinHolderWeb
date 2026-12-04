import type { APIContext } from "astro";
import { ApiError, isApiUnavailableError } from "../api/errors";
import type { TokenResponse } from "../api/types";
import {
    accessTokenIsValid,
    destroySession,
    getAuth,
    getRequestRotation,
    reloadAuth,
    rememberRotatedTokens,
    stageRotatedTokens,
    trackSessionRotation,
    type AuthSession,
} from "./session";

type Renew = (refreshToken: string) => Promise<TokenResponse>;
const inFlight = new Map<string, Promise<AuthSession>>();

export function sessionExpired(context: APIContext): never {
    destroySession(context);
    throw new ApiError(401, "session_expired");
}

export async function refreshSession(
    context: APIContext,
    auth: AuthSession,
    renew: Renew,
    reload = false,
): Promise<AuthSession> {
    const id = context.session?.sessionID;
    if (!id) throw new ApiError(401, "session_expired");

    const createRotation = async (isValid: () => boolean) => {
        let current = await getAuth(context);
        if (reload && current?.refreshToken === auth.refreshToken) {
            current = await reloadAuth(context, id);
        }
        if (!current) throw new ApiError(401, "session_expired");
        if (current.refreshToken !== auth.refreshToken) return current;

        const next = await renew(current.refreshToken);
        if (!isValid() || context.session?.sessionID !== id) throw new ApiError(401, "session_expired");
        if (next.sessionId !== current.sessionId || next.user.id !== current.user.id) {
            throw new ApiError(503, "api_unavailable");
        }
        stageRotatedTokens(context, next);
        return next;
    };

    const startRotation = () => {
        const rotation = trackSessionRotation(id);
        const flight = createRotation(rotation.isValid).finally(() => {
            rotation.finish();
            inFlight.delete(id);
        });
        inFlight.set(id, flight);
        return flight;
    };

    let latest: AuthSession | undefined;
    while (!latest) {
        const shared = inFlight.get(id);
        const result = await (shared ?? startRotation());
        if (context.session?.sessionID !== id) throw new ApiError(401, "session_expired");
        if (!shared || result.refreshToken !== auth.refreshToken) latest = result;
    }
    rememberRotatedTokens(context, latest);
    return latest;
}

export async function refreshIfNeeded(
    context: APIContext,
    auth: AuthSession,
    renew: Renew,
    reload = false,
): Promise<AuthSession> {
    if (Date.parse(auth.accessTokenExpiresAt) - Date.now() >= 60_000) return auth;
    if (getRequestRotation(context) === auth && accessTokenIsValid(auth)) return auth;

    try {
        return await refreshSession(context, auth, renew, reload);
    } catch (error) {
        if (error instanceof ApiError && error.status === 401) sessionExpired(context);
        if (
            (isApiUnavailableError(error) || (error instanceof ApiError && error.status === 429)) &&
            accessTokenIsValid(auth)
        ) {
            return auth;
        }
        if (error instanceof ApiError && error.status === 429) {
            throw new ApiError(503, "api_unavailable", { retryAfterSeconds: error.retryAfterSeconds });
        }
        throw error;
    }
}
