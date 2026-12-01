import { useMemo, useState } from "react";
import {
    Badge,
    Button,
    ConfirmDialog,
    DataTable,
    ErrorState,
    SectionHeader,
    Toast,
    Value,
    type DataTableColumn,
} from "../../ui/index.ts";
import type { AuthSessionDto } from "../../../lib/api/types.ts";
import { fetchApi } from "../../../lib/client/api.ts";
import { copy } from "../../../lib/copy/index.ts";
import { abbreviateUserAgent, sessionDeviceLabel, toClientApiError } from "./account-data.ts";

const text = copy.account.sessions;
const LOGGED_OUT_HREF = "/login?status=logged_out";

type Notice = { message: string; variant: "success" | "error" };
type Pending = { kind: "revoke"; session: AuthSessionDto } | { kind: "logoutAll" };

export interface SessionsBlockProps {
    hydrated: boolean;
    sessions: AuthSessionDto[];
    loading: boolean;
    loadError: string | null;
    onReload: () => Promise<void>;
}

export function SessionsBlock({ hydrated, sessions, loading, loadError, onReload }: SessionsBlockProps) {
    const [pending, setPending] = useState<Pending | null>(null);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [dialogError, setDialogError] = useState<string | null>(null);
    const [notice, setNotice] = useState<Notice | null>(null);

    function open(next: Pending) {
        setDialogError(null);
        setNotice(null);
        setPending(next);
        setDialogOpen(true);
    }

    function close() {
        if (!submitting) setDialogOpen(false);
    }

    async function confirm() {
        if (!pending || !dialogOpen || submitting) return;
        setSubmitting(true);
        setDialogError(null);
        try {
            const result =
                pending.kind === "revoke"
                    ? await fetchApi<{ loggedOut: boolean }>(`/api/account/sessions/${pending.session.id}`, {
                          method: "DELETE",
                      })
                    : await fetchApi<{ loggedOut: true }>("/api/account/logout-all", { method: "POST" });
            if (result.loggedOut) {
                window.location.assign(LOGGED_OUT_HREF);
                return;
            }
            setDialogOpen(false);
            setNotice({ message: text.revoked, variant: "success" });
            await onReload();
        } catch (error) {
            const apiError = toClientApiError(error);
            if (apiError.code === "session_not_found") {
                setDialogOpen(false);
                setNotice({ message: apiError.message, variant: "error" });
                await onReload();
            } else {
                setDialogError(apiError.message);
            }
        } finally {
            setSubmitting(false);
        }
    }

    const columns = useMemo<DataTableColumn<AuthSessionDto>[]>(
        () => [
            {
                key: "device",
                header: text.device,
                emphasis: true,
                render: row => (
                    <span className="inline-flex flex-wrap items-center gap-2">
                        {row.deviceName ?? <Value value={null} format="integer" nullReason={text.deviceNull} />}
                        {row.current && <Badge variant="accent">{text.current}</Badge>}
                    </span>
                ),
            },
            { key: "client", header: text.client, render: row => copy.account.clients[row.client] },
            { key: "ip", header: text.ip, render: row => <span className="tnum">{row.ipAddress}</span> },
            {
                key: "browser",
                header: text.browser,
                render: row => {
                    const browser = abbreviateUserAgent(row.userAgent);
                    return browser === null ? (
                        <Value value={null} format="integer" nullReason={text.userAgentNull} />
                    ) : (
                        <span title={row.userAgent ?? undefined}>{browser}</span>
                    );
                },
            },
            {
                key: "createdAt",
                header: text.createdAt,
                numeric: true,
                render: row => <Value value={row.createdAt} format="datetime" />,
            },
            {
                key: "lastUsedAt",
                header: text.lastUsedAt,
                numeric: true,
                render: row => <Value value={row.lastUsedAt} format="datetime" />,
            },
            {
                key: "expiresAt",
                header: text.expiresAt,
                numeric: true,
                render: row => <Value value={row.expiresAt} format="datetime" />,
            },
            {
                key: "actions",
                header: text.actions,
                align: "right",
                render: row => (
                    <Button
                        variant="ghost"
                        size="sm"
                        disabled={!hydrated}
                        onClick={() => open({ kind: "revoke", session: row })}
                        aria-label={`${text.revoke}: ${sessionDeviceLabel(row)}`}
                    >
                        {text.revoke}
                    </Button>
                ),
            },
        ],
        [hydrated],
    );

    const dialogTitle =
        pending?.kind === "revoke" ? text.revokeTitle(sessionDeviceLabel(pending.session)) : text.logoutAll;
    const dialogDescription =
        pending?.kind === "revoke"
            ? pending.session.current
                ? text.revokeCurrentDescription
                : text.revokeDescription
            : text.logoutAllDescription;

    return (
        <section>
            <SectionHeader number="02" title={text.title} meta={text.count(sessions.length)} />

            {notice && (
                <div className="mb-5">
                    <Toast message={notice.message} variant={notice.variant} onDismiss={() => setNotice(null)} />
                </div>
            )}

            {loading && (
                <p role="status" aria-live="polite" className="mb-4 text-[12px] font-semibold text-muted">
                    {text.updating}
                </p>
            )}

            {loadError ? (
                <ErrorState title={text.loadError} description={loadError} onRetry={() => void onReload()} />
            ) : (
                <div className={`transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}>
                    <DataTable
                        columns={columns}
                        rows={sessions}
                        rowKey={row => row.id}
                        caption={text.caption}
                        emptyState={<p className="m-0 text-[14px] text-muted">{text.empty}</p>}
                    />
                </div>
            )}

            <div className="mt-6 flex flex-wrap items-start gap-x-6 gap-y-4 border-t border-rule pt-5">
                <Button variant="secondary" disabled={!hydrated} onClick={() => open({ kind: "logoutAll" })}>
                    {text.logoutAll}
                </Button>
                <form method="post" action="/auth/logout" className="flex flex-col gap-1">
                    <Button type="submit" variant="ghost">
                        {text.logout}
                    </Button>
                    <span className="text-[12px] text-muted">{text.logoutHint}</span>
                </form>
            </div>

            <ConfirmDialog
                open={dialogOpen}
                title={dialogTitle}
                description={dialogDescription}
                confirmLabel={pending?.kind === "logoutAll" ? text.logoutAllConfirm : text.revoke}
                loading={submitting}
                onConfirm={() => void confirm()}
                onClose={close}
            >
                {dialogError && (
                    <p role="alert" className="m-0 text-[14px] font-medium text-danger">
                        {dialogError}
                    </p>
                )}
            </ConfirmDialog>
        </section>
    );
}
