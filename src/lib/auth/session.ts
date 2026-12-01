import type { APIContext } from "astro";
import type { TokenResponse } from "../api/types";

export type AuthSession = TokenResponse;
type SessionContext = Pick<APIContext, "session">;
type Session = NonNullable<APIContext["session"]>;

const authKey = "auth";
type SessionWrite = { owner: Session; auth: AuthSession; writing: boolean };
type RotationState = { active: boolean; revoked: boolean; write?: SessionWrite };
const rotations = new Map<string, RotationState>();
const requestRotations = new WeakMap<Session, AuthSession>();

export const accessTokenIsValid = (auth: AuthSession) => Date.parse(auth.accessTokenExpiresAt) > Date.now();

export function saveTokens(context: SessionContext, tokens: TokenResponse): void {
    if (!context.session) throw new Error("Astro sessions are unavailable");
    const { accessToken, accessTokenExpiresAt, refreshToken, refreshTokenExpiresAt, sessionId, user } = tokens;
    const ttl = Math.max(0, Math.floor((Date.parse(refreshTokenExpiresAt) - Date.now()) / 1000));
    context.session.set(
        authKey,
        {
            accessToken,
            accessTokenExpiresAt,
            refreshToken,
            refreshTokenExpiresAt,
            sessionId,
            user: { id: user.id, username: user.username },
        },
        { ttl },
    );
}

export function stageRotatedTokens(context: SessionContext, tokens: TokenResponse): void {
    const session = context.session;
    const id = session?.sessionID;
    const state = id ? rotations.get(id) : undefined;
    if (!session || !state) throw new Error("Astro session rotation is unavailable");

    const pending = state.write;
    const owner = pending && !pending.writing ? pending.owner : session;
    saveTokens({ session: owner }, tokens);
    state.write = { owner, auth: tokens, writing: false };
}

function discardIdleRotation(id: string, state: RotationState) {
    if (!state.active && !state.write) rotations.delete(id);
}

export function trackSessionRotation(id: string) {
    const state = rotations.get(id) ?? { active: false, revoked: false };
    state.active = true;
    rotations.set(id, state);

    return {
        isValid: () => !state.revoked,
        finish: () => {
            state.active = false;
            discardIdleRotation(id, state);
        },
    };
}

export function beginSessionWrite(id: string): () => void {
    const state = rotations.get(id);
    const pending = state?.write;
    if (pending) pending.writing = true;
    return () => {
        if (pending && state?.write === pending) {
            state.write = undefined;
            discardIdleRotation(id, state);
        }
    };
}

export async function getAuth(context: SessionContext): Promise<AuthSession | undefined> {
    const session = context.session;
    if (!session) return undefined;

    const saved: AuthSession | undefined = await session.get(authKey);
    const rotation = session.sessionID ? rotations.get(session.sessionID) : undefined;
    if (rotation?.revoked) return undefined;
    if (rotation?.write) requestRotations.set(session, rotation.write.auth);
    const auth = getRequestRotation(context) ?? saved;
    if (!auth) return undefined;
    if (Date.parse(auth.refreshTokenExpiresAt) > Date.now()) return auth;

    destroySession(context);
    return undefined;
}

export async function hasSession(context: SessionContext): Promise<boolean> {
    return Boolean(await getAuth(context));
}

export function rememberRotatedTokens(context: SessionContext, auth: AuthSession): void {
    if (context.session) requestRotations.set(context.session, auth);
}

export function getRequestRotation(context: SessionContext): AuthSession | undefined {
    return context.session ? requestRotations.get(context.session) : undefined;
}

export async function reloadAuth(context: SessionContext, id: string): Promise<AuthSession | undefined> {
    if (!context.session) return undefined;
    if (rotations.get(id)?.write) return getAuth(context);
    requestRotations.delete(context.session);
    await context.session.load(id);
    return getAuth(context);
}

export function destroySession(context: SessionContext): void {
    const session = context.session;
    const id = session?.sessionID;
    const rotation = id ? rotations.get(id) : undefined;
    if (rotation && id) {
        const pending = rotation.write;
        rotation.revoked = true;
        rotation.write = undefined;
        discardIdleRotation(id, rotation);
        if (pending && pending.owner !== session) {
            requestRotations.delete(pending.owner);
            pending.owner.destroy();
        }
    }
    if (session) requestRotations.delete(session);
    session?.destroy();
}
