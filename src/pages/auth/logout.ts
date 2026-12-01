import type { APIRoute } from "astro";
import { logout } from "../../lib/api/client";
import { destroySession, getAuth } from "../../lib/auth/session";

export const POST: APIRoute = async ctx => {
    const confirmed = await getAuth(ctx).then(
        auth =>
            !auth ||
            logout(ctx, auth.refreshToken).then(
                () => true,
                () => false,
            ),
        () => false,
    );
    destroySession(ctx);
    return ctx.redirect(confirmed ? "/login?status=logged_out" : "/login?status=logged_out_local", 303);
};
