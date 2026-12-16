import { useEffect, useRef, useState } from 'react';

const DEBOUNCE_MS = 250;
const EMPTY = [];

function usePagedList(fetcher, changeEvent, filters = {}) {
    const { query = '', year = null, tag = null } = filters;
    const [debouncedQuery, setDebouncedQuery] = useState(query);
    const [page, setPage] = useState(1);
    const [version, setVersion] = useState(0);
    const [state, setState] = useState({ items: EMPTY, total: 0, pages: 1, years: EMPTY, tags: EMPTY });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const fetcherRef = useRef(fetcher);
    fetcherRef.current = fetcher;
    const filterKey = `${debouncedQuery}\u0000${year ?? ''}\u0000${tag ?? ''}`;
    const lastFilterKey = useRef(filterKey);

    useEffect(() => {
        if (query === debouncedQuery) return undefined;
        const timer = setTimeout(() => setDebouncedQuery(query), DEBOUNCE_MS);
        return () => clearTimeout(timer);
    }, [query, debouncedQuery]);

    useEffect(() => {
        if (!changeEvent) return undefined;
        const reload = () => setVersion((value) => value + 1);
        document.addEventListener(changeEvent, reload);
        return () => document.removeEventListener(changeEvent, reload);
    }, [changeEvent]);

    useEffect(() => {
        let targetPage = page;
        if (lastFilterKey.current !== filterKey) {
            lastFilterKey.current = filterKey;
            if (page !== 1) {
                setPage(1);
                return undefined;
            }
            targetPage = 1;
        }
        let stale = false;
        setLoading(true);
        setError(null);
        Promise.resolve(fetcherRef.current({ query: debouncedQuery, year, tag, page: targetPage }))
            .then((result) => {
                if (stale) return;
                const pageSize = result?.pageSize || 50;
                const total = result?.total ?? 0;
                setState({
                    items: result?.items ?? EMPTY,
                    total,
                    pages: Math.max(1, Math.ceil(total / pageSize)),
                    years: result?.years ?? EMPTY,
                    tags: result?.tags ?? EMPTY,
                });
                if (result?.page && result.page !== targetPage) setPage(result.page);
                setLoading(false);
            })
            .catch((err) => {
                if (stale) return;
                setError(err);
                setLoading(false);
            });
        return () => {
            stale = true;
        };
    }, [page, filterKey, version]);

    return { ...state, page, setPage, loading, error };
}

export default usePagedList;
