import { useState, useEffect } from 'react';

function useNumberOneRuns() {
    const [runs, setRuns] = useState([])

    useEffect(() => {
        if (!window.electronAPI?.numberOneRunsFetch) {
            return undefined
        }
        let stale = false
        let latest = 0
        function refresh() {
            const request = ++latest
            Promise.resolve(window.electronAPI.numberOneRunsFetch())
                .then((result) => {
                    if (!stale && request === latest) setRuns(Array.isArray(result) ? result : [])
                })
                .catch(() => {
                    if (!stale && request === latest) setRuns([])
                })
        }
        refresh()
        document.addEventListener('historical-data-onchange', refresh)
        return () => {
            stale = true
            document.removeEventListener('historical-data-onchange', refresh)
        }
    }, []);

    return runs
}

export default useNumberOneRuns;
