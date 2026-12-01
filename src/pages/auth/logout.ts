import type { APIRoute } from "astro";
import { logout } from "../../lib/api/client";
import { destroySession, getAuth } from "../../lib/auth/session";

export const POST: APIRoute = async ctx => {
    try {
        const auth = await getAuth(ctx).catch(() => undefined);
        if (auth) await logout(ctx, auth.refreshToken).catch(() => undefined);
    } finally {
        destroySession(ctx);
    }
    return ctx.redirect("/login?status=logged_out", 303);
};
