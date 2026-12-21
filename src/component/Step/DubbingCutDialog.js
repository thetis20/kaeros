import 'react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconTrash, IconX, IconPlayerPlay, IconPlayerStop, IconPlus, IconCurrentLocation } from '@tabler/icons-react';
import { toFileUrl } from '../../lib/mediaUrl';
import { fadeWindow, fadeOpacity, fadeInWindow, fadeInOpacity, previewWindow } from '../../lib/mediaWindow';
import { formatMs, segmentErrors } from '../../lib/duration';
import BlackFadeOverlay from '../Media/BlackFadeOverlay';
import DurationInput from '../Form/DurationInput';
import CutTimeline from './CutTimeline';
import { stepFrames } from '../../lib/timeline';

const DEFAULT_FADE_MS = 1000;
const DEFAULT_SEGMENT_MS = 10000;

function sumMs(segments) {
    return segments.reduce((total, s) => {
        const ms = Number(s.endOffsetMs) - (Number(s.startOffsetMs) || 0);
        return Number.isFinite(ms) && ms > 0 ? total + ms : total;
    }, 0);
}

function DubbingCutDialog({ value, onValidate, onClose }) {
    const { t } = useTranslation();
    const videoRef = useRef(null);
    const [segments, setSegments] = useState(() => (Array.isArray(value.segments) ? value.segments : []).map(s => ({ ...s })));
    const [mediaDurationMs, setMediaDurationMs] = useState(null);
    const [errorsByIndex, setErrorsByIndex] = useState({});
    const [noneError, setNoneError] = useState(false);
    const [cutting, setCutting] = useState(false);
    const [cutError, setCutError] = useState(null);
    const [playing, setPlaying] = useState(null);
    const [videoPlaying, setVideoPlaying] = useState(false);
    const [overlayOpacity, setOverlayOpacity] = useState(0);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [positionMs, setPositionMs] = useState(0);
    const [zoom, setZoom] = useState(1);
    const [fps, setFps] = useState(25);
    const [volume, setVolume] = useState(1);
    const [muted, setMuted] = useState(false);
    const playRef = useRef(null);
    const dialogRef = useRef(null);
    const timelineRef = useRef(null);
    const selected = segments[selectedIndex] ? selectedIndex : Math.max(0, segments.length - 1);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (dialog && !dialog.contains(document.activeElement)) dialog.focus();
    }, []);

    useEffect(() => {
        let stale = false;
        const request = window.electronAPI?.dubbingVideoInfo?.({ file: value.file, src: value.src });
        Promise.resolve(request).then(result => {
            if (stale) return;
            if (Number.isFinite(result.fps) && result.fps > 0) setFps(result.fps);
        }).catch(() => {});
        return () => { stale = true; };
    }, [value.file, value.src]);

    useEffect(() => {
        const video = videoRef.current;
        if (!video || typeof video.requestVideoFrameCallback !== 'function') return undefined;
        let handle;
        const onFrame = (now, metadata) => {
            setPositionMs(Math.round(metadata.mediaTime * 1000));
            handle = video.requestVideoFrameCallback(onFrame);
        };
        handle = video.requestVideoFrameCallback(onFrame);
        return () => video.cancelVideoFrameCallback?.(handle);
    }, []);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;
        let blobUrl = null;
        if (value.file && typeof URL.createObjectURL === 'function') {
            blobUrl = URL.createObjectURL(value.file);
            video.src = blobUrl;
        } else if (value.src) {
            video.src = toFileUrl(value.src);
        }
        return () => {
            if (blobUrl && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(blobUrl);
        };
    }, [value.file, value.src]);

    useEffect(() => {
        if (mediaDurationMs === null) return;
        setSegments(current => current.length > 0 ? current.map(s => (
            s.endOffsetMs === null || s.endOffsetMs === undefined || s.endOffsetMs === '' ? {...s, endOffsetMs: mediaDurationMs} : s
        )) : [
            { startOffsetMs: 0, endOffsetMs: mediaDurationMs, fadeInMs: DEFAULT_FADE_MS, fadeOutMs: DEFAULT_FADE_MS },
        ]);
    }, [mediaDurationMs]);

    function handleKeyDown(event) {
        event.stopPropagation();
        if (event.key === 'Escape' && !cutting) onClose();
        if (cutting) return;
        const target = event.target;
        if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName)) return;
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const video = videoRef.current;
        const clampMs = (ms) => Math.min(Math.max(ms, 0), mediaDurationMs || 0);
        switch (event.key) {
            case 'ArrowLeft':
            case 'ArrowRight': {
                if (!video || !mediaDurationMs) return;
                const direction = event.key === 'ArrowRight' ? 1 : -1;
                if (playRef.current !== null) stopPlayback();
                else if (!video.paused) video.pause();
                seek(clampMs(event.shiftKey ? currentPositionMs() + direction * 1000 : stepFrames(currentPositionMs(), direction, fps)));
                break;
            }
            case ' ':
                if (!video) return;
                togglePlay();
                break;
            case 'i':
            case 'I':
            case 'o':
            case 'O':
                if (!segments[selected]) return;
                updateSegment(selected, { [event.key.toLowerCase() === 'i' ? 'startOffsetMs' : 'endOffsetMs']: currentPositionMs() });
                break;
            case '+':
            case '=':
                timelineRef.current?.zoomIn();
                break;
            case '-':
                timelineRef.current?.zoomOut();
                break;
            default:
                return;
        }
        event.preventDefault();
    }

    function togglePlay() {
        const video = videoRef.current;
        if (!video) return;
        if (playRef.current !== null) stopPlayback();
        else if (video.paused) video.play?.()?.catch?.(() => {});
        else video.pause();
    }

    function handleOverlayClick() {
        if (!cutting) onClose();
    }

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;
        video.volume = volume;
        video.muted = muted;
    }, [volume, muted]);

    function applyAudio(video) {
        if (!video) return;
        video.volume = volume;
        video.muted = muted;
    }

    function handleVolumeChange(v) {
        setVolume(v);
        if (v > 0 && muted) setMuted(false);
    }

    function handleLoadedMetadata(e) {
        applyAudio(e.target);
        const d = e.target.duration;
        if (Number.isFinite(d) && d > 0) setMediaDurationMs(Math.round(d * 1000));
    }

    function currentPositionMs() {
        return Math.round((videoRef.current?.currentTime || 0) * 1000);
    }

    function updateSegment(index, patch) {
        setSegments(current => current.map((s, i) => i === index ? { ...s, ...patch } : s));
        setErrorsByIndex(current => ({ ...current, [index]: undefined }));
        setNoneError(false);
        setCutError(null);
    }

    function addSegment() {
        const start = currentPositionMs();
        const end = mediaDurationMs ? Math.min(start + DEFAULT_SEGMENT_MS, mediaDurationMs) : start + DEFAULT_SEGMENT_MS;
        setSegments(current => [...current, { startOffsetMs: start, endOffsetMs: end, fadeInMs: DEFAULT_FADE_MS, fadeOutMs: DEFAULT_FADE_MS }]);
        setSelectedIndex(segments.length);
        setNoneError(false);
    }

    function removeSegment(index) {
        setSegments(current => current.filter((_, i) => i !== index));
        setErrorsByIndex({});
        setSelectedIndex(Math.max(0, index - 1));
        stopPlayback();
    }

    function seek(ms) {
        const video = videoRef.current;
        if (!video) return;
        video.currentTime = ms / 1000;
        setPositionMs(ms);
    }

    function selectSegment(index) {
        if (cutting) return;
        stopPlayback();
        setSelectedIndex(index);
        seek(Number(segments[index]?.startOffsetMs) || 0);
    }

    function stopPlayback() {
        const wasPlaying = playRef.current !== null;
        playRef.current = null;
        setPlaying(null);
        setOverlayOpacity(0);
        if (wasPlaying) videoRef.current?.pause();
    }

    function opacityAt(time, play, duration) {
        const fadeIn = fadeInWindow(play.startSec, play.endSec, duration, play.fadeInMs);
        const fadeOut = fadeWindow(play.startSec, play.endSec, duration, play.fadeOutMs);
        return Math.max(fadeInOpacity(time, fadeIn), fadeOpacity(time, fadeOut));
    }

    function startQueueItem(video, queue, pos, windows) {
        const segment = segments[queue[pos]];
        const startSec = (Number(segment.startOffsetMs) || 0) / 1000;
        const endSec = (Number(segment.endOffsetMs) || 0) / 1000;
        const playStartSec = windows?.[pos]?.startSec ?? startSec;
        const playEndSec = windows?.[pos]?.endSec ?? endSec;
        const fadeInMs = segment.fadeInMs ?? DEFAULT_FADE_MS;
        const fadeOutMs = segment.fadeOutMs ?? DEFAULT_FADE_MS;
        const play = { queue, pos, windows, startSec, endSec, playStartSec, playEndSec, fadeInMs, fadeOutMs };
        playRef.current = play;
        setOverlayOpacity(opacityAt(playStartSec, play, video.duration));
        video.currentTime = playStartSec;
    }

    function playQueue(queue, mode, windows) {
        const video = videoRef.current;
        if (!video || queue.length === 0) return;
        startQueueItem(video, queue, 0, windows);
        setPlaying(mode);
        if (mode === 'all') setSelectedIndex(queue[0]);
        video.play()?.catch(() => {});
    }

    function testEdge(index, anchor) {
        const segment = segments[index];
        if (!segment) return;
        const preview = previewWindow(segment, anchor, mediaDurationMs ? mediaDurationMs / 1000 : undefined);
        const segmentEndSec = (Number(segment.endOffsetMs) || 0) / 1000;
        playQueue([index], `${index}:${anchor}`, [{ startSec: preview.startSec, endSec: Math.min(preview.endSec, segmentEndSec) }]);
    }

    function playableIndices() {
        return segments
            .map((segment, index) => ({ segment, index }))
            .filter(({ segment }) => Object.keys(segmentErrors(segment, mediaDurationMs)).length === 0)
            .map(({ index }) => index);
    }

    function togglePlayAll() {
        if (playing !== null) {
            stopPlayback();
            return;
        }
        playQueue(playableIndices(), 'all');
    }

    function handleTimeUpdate(e) {
        const video = e.target;
        setPositionMs(Math.round((video.currentTime || 0) * 1000));
        const current = playRef.current;
        if (!current) return;
        if (video.currentTime >= current.playEndSec) {
            const nextPos = current.pos + 1;
            if (nextPos < current.queue.length) {
                startQueueItem(video, current.queue, nextPos, current.windows);
                setSelectedIndex(current.queue[nextPos]);
                return;
            }
            stopPlayback();
            return;
        }
        setOverlayOpacity(opacityAt(video.currentTime, current, video.duration));
    }

    async function handleValidate() {
        const nextErrors = {};
        segments.forEach((segment, index) => {
            const errs = segmentErrors(segment, mediaDurationMs);
            if (Object.keys(errs).length > 0) nextErrors[index] = errs;
        });
        const none = segments.length === 0;
        setErrorsByIndex(nextErrors);
        setNoneError(none);
        const invalid = Object.keys(nextErrors).map(Number);
        if (invalid.length > 0) setSelectedIndex(Math.min(...invalid));
        if (none || invalid.length > 0) return;

        const cleaned = segments.map(s => ({
            startOffsetMs: Number(s.startOffsetMs),
            endOffsetMs: Number(s.endOffsetMs),
            fadeInMs: Number(s.fadeInMs ?? DEFAULT_FADE_MS),
            fadeOutMs: Number(s.fadeOutMs ?? DEFAULT_FADE_MS),
        }));
        setCutError(null);
        stopPlayback();
        if (videoRef.current && !videoRef.current.paused) videoRef.current.pause();
        setCutting(true);
        try {
            const cutSrc = await window.electronAPI.dubbingCut({ file: value.file, src: value.src, stepId: value.id, segments: cleaned });
            onValidate({ segments: cleaned, cutSrc });
        } catch (e) {
            setCutError(e?.message || String(e));
            setCutting(false);
        }
    }

    function fadeInput(index, field, label) {
        const current = segments[index][field] ?? DEFAULT_FADE_MS;
        return (
            <div className="cut-field">
                <span className="field-label">{label}</span>
                <input
                    type="number"
                    min="0"
                    step="1"
                    name={`${field}.${index}`}
                    aria-label={`${label} ${index + 1}`}
                    style={{width: 110}}
                    value={current}
                    disabled={cutting}
                    onChange={(e) => updateSegment(index, { [field]: e.target.value === '' ? '' : Number(e.target.value) })}
                />
            </div>
        );
    }

    function timeField(index, field, label) {
        const errs = errorsByIndex[index] || {};
        const invalid = field === 'startOffsetMs' ? !!errs.start : !!errs.end;
        const anchor = field === 'startOffsetMs' ? 'start' : 'end';
        const previewKey = `${index}:${anchor}`;
        const previewLabel = t(anchor === 'start' ? 'step.form.cut.testStart' : 'step.form.cut.testEnd');
        return (
            <div className="cut-field">
                <span className="field-label">{label}</span>
                <div className="cut-field-row">
                    <DurationInput
                        name={`${field}.${index}`}
                        label={`${label} ${index + 1}`}
                        value={segments[index][field] ?? ''}
                        invalid={invalid}
                        disabled={cutting}
                        onChange={(ms) => updateSegment(index, { [field]: ms })}
                    />
                    <button
                        type="button"
                        className="btn btn-sm"
                        disabled={cutting}
                        title={t('step.form.cut.currentPosition')}
                        aria-label={`${t('step.form.cut.currentPosition')} (${label} ${index + 1})`}
                        onClick={() => updateSegment(index, { [field]: currentPositionMs() })}
                    ><IconCurrentLocation size={16}/></button>
                    <button
                        type="button"
                        className="btn btn-sm"
                        disabled={cutting || (playing !== null && playing !== previewKey)}
                        title={previewLabel}
                        aria-label={`${previewLabel} (${label} ${index + 1})`}
                        onClick={() => playing === previewKey ? stopPlayback() : testEdge(index, anchor)}
                    >{playing === previewKey ? <IconPlayerStop size={16}/> : <IconPlayerPlay size={16}/>}</button>
                </div>
            </div>
        );
    }

    return (
        <div className="confirm-dialog-overlay" onClick={handleOverlayClick} onKeyDown={handleKeyDown}>
            <div ref={dialogRef} tabIndex={-1} style={{ outline: 'none' }} className="cut-dialog" role="dialog" aria-modal="true" aria-labelledby="cut-dialog-title" aria-busy={cutting} onClick={(e) => e.stopPropagation()}>
                <div className="cut-dialog-header">
                    <h3 id="cut-dialog-title">{t('step.form.cut.title')}</h3>
                    <button type="button" className="btn btn-icon" disabled={cutting} aria-label={t('step.form.cut.close')} onClick={onClose}><IconX size={18}/></button>
                </div>

                <div className={`cut-dialog-body${cutting ? ' is-busy' : ''}`} inert={cutting} aria-busy={cutting}>
                    <div className="cut-video">
                        <video
                            ref={videoRef}
                            style={{ cursor: 'pointer' }}
                            onClick={togglePlay}
                            onPlay={() => setVideoPlaying(true)}
                            onPause={() => setVideoPlaying(false)}
                            onEnded={() => setVideoPlaying(false)}
                            onLoadedMetadata={handleLoadedMetadata}
                            onTimeUpdate={handleTimeUpdate}
                        />
                        <div className="cut-video-overlay">
                            <BlackFadeOverlay opacity={overlayOpacity}/>
                        </div>
                    </div>

                    {mediaDurationMs > 0 && (
                        <>
                            <CutTimeline
                                ref={timelineRef}
                                durationMs={mediaDurationMs}
                                positionMs={positionMs}
                                segments={segments}
                                selected={selected}
                                fps={fps}
                                disabled={cutting}
                                zoom={zoom}
                                onZoomChange={setZoom}
                                onSeek={(ms) => { stopPlayback(); seek(ms); }}
                                onSelect={selectSegment}
                                onSegmentChange={(index, patch) => { setSelectedIndex(index); updateSegment(index, patch); }}
                                onDragStart={stopPlayback}
                                playing={videoPlaying || playing !== null}
                                onTogglePlay={togglePlay}
                                volume={volume}
                                muted={muted}
                                onVolumeChange={handleVolumeChange}
                                onToggleMute={() => setMuted(m => !m)}
                                labels={{
                                    play: t('step.form.cut.play'),
                                    stop: t('step.form.cut.stop'),
                                    zoomIn: t('step.form.cut.zoomIn'),
                                    zoomOut: t('step.form.cut.zoomOut'),
                                    zoomFit: t('step.form.cut.zoomFit'),
                                    volume: t('step.form.cut.volume'),
                                    mute: t('step.form.cut.mute'),
                                    unmute: t('step.form.cut.unmute'),
                                    segment: (n) => t('step.form.cut.segment', { n }),
                                }}
                            />
                            <div className="cut-shortcuts">{t('step.form.cut.shortcuts')}</div>
                        </>
                    )}

                    <div className="cut-tabs" role="tablist">
                        {segments.map((_, index) => (
                            <button
                                type="button"
                                key={index}
                                role="tab"
                                aria-selected={index === selected}
                                className={`btn btn-sm${index === selected ? ' is-active' : ''}`}
                                aria-label={t('step.form.cut.selectSegment', { n: index + 1 })}
                                disabled={cutting}
                                onClick={() => selectSegment(index)}
                            >
                                {index + 1}
                                {errorsByIndex[index] && <span className="cut-tab-error"/>}
                            </button>
                        ))}
                        <button type="button" className="btn btn-sm" disabled={cutting} aria-label={t('step.form.cut.addSegment')} title={t('step.form.cut.addSegment')} onClick={addSegment}><IconPlus size={16}/></button>
                        <button type="button" className="btn btn-sm cut-tabs-play" disabled={cutting || segments.length === 0} onClick={togglePlayAll}>
                            {playing !== null ? <><IconPlayerStop size={16}/>{t('step.form.cut.stop')}</> : <><IconPlayerPlay size={16}/>{t('step.form.cut.playAll')}</>}
                        </button>
                    </div>

                    {segments[selected] && (() => {
                        const errs = errorsByIndex[selected] || {};
                        const segment = segments[selected];
                        const durationMs = Number(segment.endOffsetMs) - (Number(segment.startOffsetMs) || 0);
                        return (
                            <div className="cut-editor" data-testid={`cut-segment-${selected}`}>
                                <div className="cut-editor-title">{t('step.form.cut.segment', { n: selected + 1 })}</div>
                                <div className="cut-editor-grid">
                                    {timeField(selected, 'startOffsetMs', t('step.form.cut.start'))}
                                    {timeField(selected, 'endOffsetMs', t('step.form.cut.end'))}
                                    <div className="cut-field">
                                        <span className="field-label">{t('step.form.cut.duration')}</span>
                                        <span className="cut-duration">{Number.isFinite(durationMs) && durationMs > 0 ? formatMs(durationMs) : '—'}</span>
                                    </div>
                                    {fadeInput(selected, 'fadeInMs', t('step.form.cut.fadeIn'))}
                                    {fadeInput(selected, 'fadeOutMs', t('step.form.cut.fadeOut'))}
                                    <div className="cut-field cut-editor-actions">
                                        <button type="button" className="btn btn-icon" disabled={cutting} aria-label={t('step.form.cut.removeSegment', { n: selected + 1 })} onClick={() => removeSegment(selected)}><IconTrash size={18}/></button>
                                    </div>
                                </div>
                                {errs.start && <div className="invalid-feedback">{t('step.form.cut.error.start')}</div>}
                                {errs.end && <div className="invalid-feedback">{t(`step.form.cut.error.${errs.end}`)}</div>}
                                {errs.fade && <div className="invalid-feedback">{t(`step.form.cut.error.${errs.fade}`)}</div>}
                            </div>
                        );
                    })()}
                    {noneError && <div className="invalid-feedback">{t('step.form.cut.error.none')}</div>}
                </div>

                <div className="cut-dialog-footer">
                    <div className="cut-dialog-status">
                        <strong>{t('step.form.cut.total', { time: formatMs(sumMs(segments)) })}</strong>
                        {cutting && <span role="status">{t('step.form.cut.cutting')}</span>}
                        {cutError && <span className="invalid-feedback" role="alert">{cutError}</span>}
                    </div>
                    <div className="confirm-dialog-actions">
                        <button type="button" className="btn" disabled={cutting} onClick={onClose}>{t('step.form.cut.cancel')}</button>
                        <button type="button" className="btn btn-accent-solid" disabled={cutting} onClick={handleValidate}>{t('step.form.cut.validate')}</button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default DubbingCutDialog;
