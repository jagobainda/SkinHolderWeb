import { useEffect, useRef, useState, type SetStateAction } from "react";
import { toSearchParams, type Query } from "../api/queries";
import { rangeToDates, type Range } from "../filters";
import { copy } from "../copy";
import { ClientApiError, fetchApi } from "./api";

type Status = "idle" | "loading" | "error";
type FilterState<T> = { data: T; status: Status; error: ClientApiError | null };

function toApiQuery({ range, from, to, ...query }: Query): Query {
    const dates = typeof range === "string" ? rangeToDates(range as Range) : { from, to };
    return { ...query, ...dates };
}

export function useFilteredData<T, Q extends Query = Query>(endpoint: string, initialQuery: Q, initialData: T) {
    const [query, updateQuery] = useState(initialQuery);
    const [state, setState] = useState<FilterState<T>>({ data: initialData, status: "idle", error: null });
    const currentQuery = useRef(initialQuery);
    const request = useRef<AbortController | null>(null);

    useEffect(() => () => request.current?.abort(), []);

    function load(nextQuery: Q) {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setState(current => ({ ...current, status: "loading", error: null }));

        void fetchApi<T>(endpoint, { query: toApiQuery(nextQuery), signal: controller.signal }).then(
            data => {
                if (!controller.signal.aborted) setState({ data, status: "idle", error: null });
            },
            (error: unknown) => {
                if (controller.signal.aborted) return;
                const apiError =
                    error instanceof ClientApiError
                        ? error
                        : new ClientApiError(503, { code: "api_unavailable", message: copy.errors.api_unavailable });
                setState(current => ({ ...current, status: "error", error: apiError }));
            },
        );
    }

    function setQuery(next: SetStateAction<Q>, urlQuery?: Query | false) {
        const nextQuery = typeof next === "function" ? next(currentQuery.current) : next;
        if (urlQuery !== false) {
            const url = new URL(window.location.href);
            for (const key of Object.keys(currentQuery.current)) url.searchParams.delete(key);
            toSearchParams(urlQuery ?? nextQuery).forEach((value, key) => url.searchParams.set(key, value));
            window.history.replaceState(window.history.state, "", url);
        }

        currentQuery.current = nextQuery;
        updateQuery(nextQuery);
        load(nextQuery);
    }

    return { ...state, query, setQuery, retry: () => load(currentQuery.current) };
}
