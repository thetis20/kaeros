import { useState, useEffect } from 'react';
import { isFetchableDate } from './useHistoricalDay';

function useHistoricalEntries(date) {
    const [data, setData] = useState(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(null)
    const [version, setVersion] = useState(0)

    useEffect(() => {
        const refetch = () => setVersion((value) => value + 1)
        document.addEventListener('historical-data-onchange', refetch)
        return () => document.removeEventListener('historical-data-onchange', refetch)
    }, []);

    useEffect(() => {
        if (date && !isFetchableDate(date)) {
            return undefined
        }
        if (!date || !window.electronAPI?.historicalEntriesFetch) {
            setData(null)
            setLoading(false)
            setError(null)
            return undefined
        }
        let stale = false
        setLoading(true)
        setError(null)
        Promise.resolve(window.electronAPI.historicalEntriesFetch(date))
            .then((result) => {
                if (stale) return
                setData(result ?? null)
                setLoading(false)
            })
            .catch((err) => {
                if (stale) return
                setData(null)
                setError(err)
                setLoading(false)
            })
        return () => {
            stale = true
        }
    }, [date, version]);

    return {data, loading, error}
}

export default useHistoricalEntries;
