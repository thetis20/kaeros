import 'react';
import {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';
import {
    IconPlayerPause,
    IconPlayerPlay,
    IconPlayerStop,
    IconRepeat,
    IconTrendingDown,
} from '@tabler/icons-react';
import useAudios from '../Hook/useAudios';
import {toFileUrl} from '../../lib/mediaUrl';

const FADE_OUT_MS = 5000;
const FADE_TICK_MS = 50;

function clampVolume(value) {
    return Math.min(1, Math.max(0, value));
}

function AudioControllerItem({audio, onStop}) {
    const {t} = useTranslation();
    const playerRef = useRef(null);
    const fadeTimerRef = useRef(null);
    const preFadeVolumeRef = useRef(1);
    const [playing, setPlaying] = useState(false);
    const [loop, setLoop] = useState(false);
    const [volume, setVolume] = useState(1);
    const [fading, setFading] = useState(false);

    function getAudioEl() {
        return playerRef.current?.audio?.current;
    }

    function applyVolume(value) {
        const clamped = clampVolume(value);
        const audioEl = getAudioEl();
        if (audioEl) audioEl.volume = clamped;
        setVolume(clamped);
    }

    function clearFadeTimer() {
        if (fadeTimerRef.current !== null) {
            clearInterval(fadeTimerRef.current);
            fadeTimerRef.current = null;
        }
    }

    function cancelFade(restoreVolume) {
        clearFadeTimer();
        setFading(false);
        if (restoreVolume) applyVolume(preFadeVolumeRef.current);
    }

    function startFade() {
        const audioEl = getAudioEl();
        if (!audioEl) return;
        const startVolume = clampVolume(audioEl.volume);
        const startedAt = performance.now();
        preFadeVolumeRef.current = startVolume;
        setFading(true);
        fadeTimerRef.current = setInterval(() => {
            const progress = Math.min(1, (performance.now() - startedAt) / FADE_OUT_MS);
            applyVolume(startVolume * (1 - progress));
            if (progress >= 1) {
                clearFadeTimer();
                setFading(false);
                onStop(audio);
            }
        }, FADE_TICK_MS);
    }

    useEffect(() => clearFadeTimer, []);

    function playFromStart() {
        const audioEl = getAudioEl();
        if (!audioEl) return;
        audioEl.currentTime = (audio.startOffsetMs || 0) / 1000;
        audioEl.play()?.catch(() => {});
    }

    function handleEnded() {
        if (loop) {
            playFromStart();
            return;
        }
        clearFadeTimer();
        onStop(audio);
    }

    function handleStop() {
        clearFadeTimer();
        onStop(audio);
    }

    function handleTogglePause() {
        const audioEl = getAudioEl();
        if (!audioEl) return;
        if (playing) {
            if (fading) cancelFade(true);
            audioEl.pause();
        } else {
            audioEl.play()?.catch(() => {});
        }
    }

    function handleToggleFade() {
        if (fading) cancelFade(true);
        else startFade();
    }

    function handleVolumeChange(event) {
        if (fading) cancelFade(false);
        applyVolume(Number(event.target.value) / 100);
    }

    const pauseLabel = t(playing ? 'regie.audios.pause' : 'regie.audios.resume');
    const fadeLabel = t(fading ? 'regie.audios.cancelFade' : 'regie.audios.fade');
    const loopLabel = t('regie.audios.loop');
    const volumeLabel = t('regie.audios.volume');

    return <div className="audio-row" style={{flexDirection: 'column', alignItems: 'stretch'}}>
        <div className="audio-row-head">
            <span className="dot" style={{background: audio.color || 'var(--accent)', marginRight:'.5em'}}/>
            <span className="audio-row-name" title={audio.name}>{audio.name}</span>
            <input
                type="range"
                min="0"
                max="100"
                value={Math.round(volume * 100)}
                onChange={handleVolumeChange}
                aria-label={volumeLabel}
                title={volumeLabel}
            />
            <button
                type="button"
                className={'btn btn-icon' + (loop ? ' is-active' : '')}
                aria-label={loopLabel}
                title={loopLabel}
                aria-pressed={loop}
                onClick={() => setLoop(!loop)}
            >
                <IconRepeat/>
            </button>
            <button
                type="button"
                className={'btn btn-icon' + (fading ? ' is-active' : '')}
                aria-label={fadeLabel}
                title={fadeLabel}
                disabled={!playing && !fading}
                onClick={handleToggleFade}
            >
                <IconTrendingDown/>
            </button>
            <button
                type="button"
                className="btn btn-icon"
                aria-label={pauseLabel}
                title={pauseLabel}
                onClick={handleTogglePause}
            >
                {playing ? <IconPlayerPause/> : <IconPlayerPlay/>}
            </button>
            <button type="button" className="btn btn-icon" aria-label="stop" onClick={handleStop}>
                <IconPlayerStop/>
            </button>
        </div>
        <AudioPlayer
            ref={playerRef}
            src={toFileUrl(audio.src)}
            customControlsSection={[]}
            hasDefaultKeyBindings={false}
            onLoadedMetaData={playFromStart}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={handleEnded}
        />
    </div>
}

function AudioController() {
    const audios = useAudios();

    function onStop(audio) {
        document.dispatchEvent(new CustomEvent('audio-end', {detail: audio}));
    }

    useEffect(() => {
        function notifyPlay(event) {
            window.electronAPI.trackPlay(event.detail.id);
        }
        function notifyEnd(event) {
            window.electronAPI.trackEnd(event.detail.id);
        }
        document.addEventListener('audio-play', notifyPlay);
        document.addEventListener('audio-end', notifyEnd);
        return () => {
            document.removeEventListener('audio-play', notifyPlay);
            document.removeEventListener('audio-end', notifyEnd);
        };
    }, []);

    return <>
        {audios.map((audio) => <AudioControllerItem key={audio.id} audio={audio} onStop={onStop}/>)}
    </>;
}

export default AudioController;
