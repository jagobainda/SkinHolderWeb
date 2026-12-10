import { ArrowLink, Button, EmptyState, ErrorState, SegmentedControl } from "../../ui/index.ts";
import type { Market, RegistroPointDto } from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy.ts";
import { formatDateTime } from "../../../lib/format.ts";

export function RegistroRef({ registro }: { registro: RegistroPointDto }) {
    return (
        <a
            href={`/registros/${registro.registroId}`}
            className="tnum text-ink underline decoration-rule underline-offset-2 transition-colors hover:text-accent hover:decoration-accent"
        >
            {copy.common.registroPrefix} #{registro.registroId} · {formatDateTime(registro.date)}
        </a>
    );
}

export function ItemLink({ itemId, name }: { itemId: number; name: string }) {
    return (
        <a
            href={`/items/${itemId}`}
            className="text-ink underline decoration-rule underline-offset-2 transition-colors hover:text-accent hover:decoration-accent"
        >
            {name}
        </a>
    );
}

export function MarketPicker({
    label,
    markets,
    value,
    onChange,
}: {
    label: string;
    markets: readonly Market[];
    value: Market;
    onChange: (market: Market) => void;
}) {
    if (markets.length < 2) return null;
    return (
        <SegmentedControl
            label={label}
            options={markets.map(market => ({ value: market, label: copy.common.markets[market] }))}
            value={value}
            onChange={onChange}
        />
    );
}

export function RequestState({
    loading,
    loadingLabel = copy.common.updating,
    error,
    errorTitle,
    onRetry,
}: {
    loading: boolean;
    loadingLabel?: string;
    error: string | null;
    errorTitle: string;
    onRetry?: () => void;
}) {
    return (
        <>
            <div className="relative h-0">
                <p
                    role="status"
                    aria-live="polite"
                    className={
                        loading ? "absolute right-0 bottom-2 m-0 text-[12px] font-semibold text-muted" : "sr-only"
                    }
                >
                    {loading ? loadingLabel : ""}
                </p>
            </div>
            {error && (
                <div className="mb-section">
                    <ErrorState title={errorTitle} description={error} onRetry={onRetry} />
                </div>
            )}
        </>
    );
}

export function NoRegistrosState({
    fullRange,
    resetHref,
    onReset,
}: {
    fullRange: boolean;
    resetHref: string;
    onReset?: () => void;
}) {
    const empty = copy.common.empty;
    if (fullRange) return <EmptyState title={empty.noHistoryTitle} description={empty.noHistoryDescription} />;
    return (
        <EmptyState
            title={empty.noRangeTitle}
            description={empty.noRangeDescription}
            action={
                onReset ? (
                    <Button variant="primary" size="sm" onClick={onReset}>
                        {empty.resetRange}
                    </Button>
                ) : (
                    <ArrowLink href={resetHref} accent>
                        {empty.resetRange}
                    </ArrowLink>
                )
            }
        />
    );
}
