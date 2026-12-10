import { useState, useEffect } from 'react';

function useHistoricalDataStatus() {
    const [status, setStatus] = useState(null)

    useEffect(() => {
        if (!window.electronAPI?.historicalDataStatus) {
            return undefined
        }
        let stale = false
        function refresh() {
            Promise.resolve(window.electronAPI.historicalDataStatus())
                .then((result) => {
                    if (!stale) setStatus(result ?? null)
                })
                .catch(() => {})
        }
        refresh()
        document.addEventListener('historical-data-onchange', refresh)
        return () => {
            stale = true
            document.removeEventListener('historical-data-onchange', refresh)
        }
    }, []);

    return status
}

export default useHistoricalDataStatus;
