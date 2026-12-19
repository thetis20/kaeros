import {useCallback, useRef, useState} from 'react';
import {checkWorkflowMedia} from '../../lib/mediaCheck';

function useSessionLaunch() {
    const [checkingId, setCheckingId] = useState(null);
    const [issues, setIssues] = useState([]);
    const checkingRef = useRef(false);

    const launch = useCallback(async (workflow) => {
        if (checkingRef.current) return;
        checkingRef.current = true;
        setCheckingId(workflow.id);

        try {
            const results = await checkWorkflowMedia(workflow.id);
            const faulty = results.filter((result) => result.code !== 'ok');
            if (faulty.length) {
                setIssues(faulty);
            } else {
                window.electronAPI.sessionPlay(workflow);
            }
        } catch {
            // The check itself failed: files can't be guaranteed, so surface a
            // problem rather than silently launching a possibly broken session.
            setIssues([{
                id: 'session-launch-check-error',
                kind: 'step',
                name: workflow?.name || '',
                src: undefined,
                code: 'check-failed',
            }]);
        } finally {
            checkingRef.current = false;
            setCheckingId(null);
        }
    }, []);

    const dismiss = useCallback(() => {
        setIssues([]);
    }, []);

    return {launch, checking: checkingId !== null, checkingId, issues, dismiss};
}

export default useSessionLaunch;
