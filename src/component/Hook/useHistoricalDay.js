import { useState, useEffect } from 'react';
import moment from 'moment';

export const MIN_DATE = '1965-01-01';

export function isFetchableDate(date) {
    return /^\d{4}-\d{2}-\d{2}$/.test(date ?? '')
        && date >= MIN_DATE
        && date <= moment().format('YYYY-MM-DD');
}

function useHistoricalDay(date) {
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
        if (!date || !window.electronAPI?.historicalDayFetch) {
            setData(null)
            setLoading(false)
            setError(null)
            return undefined
        }
        let stale = false
        setLoading(true)
        setError(null)
        Promise.resolve(window.electronAPI.historicalDayFetch(date))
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

export default useHistoricalDay;
