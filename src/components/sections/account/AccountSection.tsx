import { useEffect, useRef, useState } from "react";
import { useHydrated } from "../../../lib/client/use-hydrated.ts";
import type { AuthSessionDto } from "../../../lib/api/types.ts";
import { fetchApi } from "../../../lib/client/api.ts";
import { toClientApiError } from "./account-data.ts";
import { DeleteAccountBlock } from "./DeleteAccountBlock.tsx";
import { PasswordBlock } from "./PasswordBlock.tsx";
import { SessionsBlock } from "./SessionsBlock.tsx";

export interface AccountSectionProps {
    initialSessions: AuthSessionDto[];
}

export function AccountSection({ initialSessions }: AccountSectionProps) {
    const hydrated = useHydrated();
    const [sessions, setSessions] = useState(initialSessions);
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const request = useRef<AbortController | null>(null);

    useEffect(() => {
        return () => request.current?.abort();
    }, []);

    async function reloadSessions() {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setLoading(true);
        try {
            const next = await fetchApi<AuthSessionDto[]>("/api/account/sessions", { signal: controller.signal });
            setSessions(next);
            setLoadError(null);
        } catch (error) {
            if (!controller.signal.aborted) setLoadError(toClientApiError(error).message);
        } finally {
            if (!controller.signal.aborted) setLoading(false);
        }
    }

    return (
        <div className="flex flex-col gap-section">
            <SessionsBlock
                hydrated={hydrated}
                sessions={sessions}
                loading={loading}
                loadError={loadError}
                onReload={reloadSessions}
            />
            <PasswordBlock hydrated={hydrated} onChanged={() => void reloadSessions()} />
            <DeleteAccountBlock hydrated={hydrated} />
        </div>
    );
}
