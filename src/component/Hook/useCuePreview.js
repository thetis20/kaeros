import { useCallback, useEffect, useRef, useState } from 'react';
import { toFileUrl } from '../../lib/mediaUrl';
import { toWindow, isPastEnd } from '../../lib/mediaWindow';

function useCuePreview({outputs, selectedId, refresh}) {
    const [previewId, setPreviewId] = useState(null);
    const [error, setError] = useState(false);

    const audioRef = useRef(null);
    const tokenRef = useRef(0);
    const activeIdRef = useRef(null);
    const sinkRef = useRef(null);
    const cleanupRef = useRef(null);
    const mountedRef = useRef(true);

    // Invalidating the token first makes the AbortError of a pending play()
    // (rejected by pause()) land in a catch that ignores it.
    const halt = useCallback(() => {
        tokenRef.current += 1;
        activeIdRef.current = null;
        sinkRef.current = null;
        if (cleanupRef.current) {
            cleanupRef.current();
            cleanupRef.current = null;
        }
        const audio = audioRef.current;
        if (audio) {
            audio.pause();
            audio.removeAttribute('src');
        }
    }, []);

    const stop = useCallback(() => {
        halt();
        if (mountedRef.current) setPreviewId(null);
    }, [halt]);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            halt();
        };
    }, [halt]);

    useEffect(() => {
        if (activeIdRef.current === null) return;
        const stillAvailable = selectedId !== null
            && selectedId === sinkRef.current
            && outputs.some((o) => o.deviceId === selectedId);
        if (!stillAvailable) stop();
    }, [outputs, selectedId, stop]);

    const toggle = useCallback(async (track) => {
        if (activeIdRef.current === track.id) {
            stop();
            return;
        }
        halt();
        const token = tokenRef.current;
        const sinkId = selectedId;
        activeIdRef.current = track.id;
        sinkRef.current = sinkId;
        setError(false);
        setPreviewId(track.id);

        const isCurrent = () => token === tokenRef.current;
        const fail = () => {
            if (!isCurrent()) return;
            halt();
            if (mountedRef.current) {
                setPreviewId(null);
                setError(true);
            }
        };

        try {
            const fresh = await refresh();
            if (!isCurrent()) return;
            if (sinkId === null || sinkId === undefined || !fresh.some((o) => o.deviceId === sinkId)) {
                fail();
                return;
            }

            if (!audioRef.current) audioRef.current = new Audio();
            const audio = audioRef.current;
            if (typeof audio.setSinkId !== 'function') {
                fail();
                return;
            }
            await audio.setSinkId(sinkId);
            if (!isCurrent()) return;

            const {startSec, endSec} = toWindow(track);

            const onLoaded = () => {
                if (!isCurrent()) return;
                audio.currentTime = startSec;
                const started = audio.play();
                if (started && typeof started.catch === 'function') {
                    started.catch(() => fail());
                }
            };
            const onEnded = () => {
                if (isCurrent()) stop();
            };
            const onTimeUpdate = () => {
                if (isCurrent() && isPastEnd(audio.currentTime, endSec)) stop();
            };
            const onError = () => fail();

            audio.addEventListener('loadedmetadata', onLoaded);
            audio.addEventListener('ended', onEnded);
            audio.addEventListener('timeupdate', onTimeUpdate);
            audio.addEventListener('error', onError);
            cleanupRef.current = () => {
                audio.removeEventListener('loadedmetadata', onLoaded);
                audio.removeEventListener('ended', onEnded);
                audio.removeEventListener('timeupdate', onTimeUpdate);
                audio.removeEventListener('error', onError);
            };

            audio.src = toFileUrl(track.src);
        } catch {
            fail();
        }
    }, [selectedId, refresh, halt, stop]);

    return {previewId, error, toggle, stop};
}

export default useCuePreview;
