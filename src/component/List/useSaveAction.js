import { useEffect, useRef, useState } from 'react';

function useSaveAction() {
    const [saving, setSaving] = useState(false);
    const inFlight = useRef(false);
    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    function start(task, onSuccess, onError) {
        if (inFlight.current) return true;
        inFlight.current = true;
        setSaving(true);
        Promise.resolve()
            .then(task)
            .then(
                (result) => {
                    inFlight.current = false;
                    if (!mounted.current) return;
                    setSaving(false);
                    onSuccess?.(result);
                },
                (error) => {
                    inFlight.current = false;
                    if (!mounted.current) return;
                    setSaving(false);
                    onError?.(error);
                },
            );
        return true;
    }

    return { saving, start };
}

export default useSaveAction;
