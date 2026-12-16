import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { splitOutputs } from '../../lib/audioOutputs';

export const STORAGE_KEY = 'kaeros.previewOutput';

const EMPTY = {defaultLabel: null, defaultId: null, secondary: []};

function readRemembered() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
        if (parsed && typeof parsed === 'object') return parsed;
    } catch {
        // corrupt value: behave as if nothing was remembered
    }
    return null;
}

function writeRemembered(value) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
        // storage unavailable: the choice just won't persist
    }
}

// Never falls back to another output when the remembered one is the live
// default: that other output would be the audience speakers.
export function resolveSelection({secondary, defaultId, defaultLabel}, remembered) {
    if (remembered) {
        if (remembered.deviceId && remembered.deviceId === defaultId) return null;
        const byId = secondary.find((o) => o.deviceId === remembered.deviceId);
        if (byId) return byId.deviceId;
        const byLabel = remembered.label && secondary.find((o) => o.label === remembered.label);
        if (byLabel) return byLabel.deviceId;
        if (remembered.label && remembered.label === defaultLabel) return null;
    }
    return secondary.length > 0 ? secondary[0].deviceId : null;
}

function useAudioOutputs() {
    const [state, setState] = useState(EMPTY);
    const [remembered, setRemembered] = useState(readRemembered);
    const requestRef = useRef(0);
    const latestRef = useRef(EMPTY.secondary);
    const mountedRef = useRef(true);

    const refresh = useCallback(async () => {
        const request = ++requestRef.current;
        let next = EMPTY;
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            next = splitOutputs(devices);
        } catch {
            next = EMPTY;
        }
        if (request !== requestRef.current) return latestRef.current;
        latestRef.current = next.secondary;
        if (mountedRef.current) setState(next);
        return next.secondary;
    }, []);

    useEffect(() => {
        mountedRef.current = true;
        refresh();
        const mediaDevices = navigator.mediaDevices;
        const canListen = mediaDevices && typeof mediaDevices.addEventListener === 'function';
        if (canListen) mediaDevices.addEventListener('devicechange', refresh);
        return () => {
            mountedRef.current = false;
            if (canListen) mediaDevices.removeEventListener('devicechange', refresh);
        };
    }, [refresh]);

    const selectedId = useMemo(() => resolveSelection(state, remembered), [state, remembered]);

    const select = useCallback((deviceId) => {
        const output = state.secondary.find((o) => o.deviceId === deviceId);
        if (!output) return;
        const value = {deviceId: output.deviceId, label: output.label};
        writeRemembered(value);
        setRemembered(value);
    }, [state.secondary]);

    return {
        outputs: state.secondary,
        defaultLabel: state.defaultLabel,
        selectedId,
        select,
        refresh,
    };
}

export default useAudioOutputs;
