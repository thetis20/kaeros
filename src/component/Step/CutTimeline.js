import {useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {IconPlayerPlay, IconPlayerStop, IconVolume, IconVolumeOff} from '@tabler/icons-react';
import './CutTimeline.css';
import {applyDrag, formatTimecode, frameIndex, frameMs, snap, tickStep} from '../../lib/timeline';

const FALLBACK_WIDTH = 1000;
const MIN_FRAME_PX = 12;
const SNAP_TOLERANCE_PX = 8;
const CLICK_THRESHOLD_PX = 3;
const ZOOM_BUTTON_FACTOR = 1.5;

function ruleLabel(ms, major) {
    let label = formatTimecode(ms);
    if (label.startsWith('00:')) label = label.slice(3);
    if (major >= 1000) label = label.replace(/\.\d{3}$/, '');
    return label;
}

function segmentBounds(segment) {
    return {start: Number(segment?.startOffsetMs) || 0, end: Number(segment?.endOffsetMs) || 0};
}

export default function CutTimeline({
    durationMs,
    positionMs = 0,
    segments = [],
    selected,
    fps = 25,
    disabled = false,
    onSeek,
    onSelect,
    onSegmentChange,
    onDragStart,
    zoom = 1,
    onZoomChange,
    playing = false,
    onTogglePlay,
    volume = 1,
    muted = false,
    onVolumeChange,
    onToggleMute,
    labels = {},
    ref,
}) {
    const viewportRef = useRef(null);
    const trackRef = useRef(null);
    const anchorRef = useRef(null);
    const dragRef = useRef(null);
    const seekingRef = useRef(false);
    const [viewportWidth, setViewportWidth] = useState(0);
    const [scrollLeft, setScrollLeft] = useState(0);

    const width = viewportWidth || FALLBACK_WIDTH;
    const safeDuration = durationMs > 0 ? durationMs : 1;
    const maxZoom = Math.max(1, (MIN_FRAME_PX / frameMs(fps)) * safeDuration / width);
    const effectiveZoom = Math.min(Math.max(Number(zoom) || 1, 1), maxZoom);
    const pxPerMs = (width * effectiveZoom) / safeDuration;
    const trackWidth = safeDuration * pxPerMs;

    const live = useRef({});
    live.current = {pxPerMs, width, zoom: effectiveZoom, maxZoom, positionMs, disabled, onZoomChange};

    useLayoutEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport) return undefined;
        const measure = () => setViewportWidth(viewport.clientWidth);
        measure();
        if (typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(measure);
        observer.observe(viewport);
        return () => observer.disconnect();
    }, []);

    useLayoutEffect(() => {
        const anchor = anchorRef.current;
        const viewport = viewportRef.current;
        if (!anchor || !viewport) return;
        anchorRef.current = null;
        const next = Math.max(0, anchor.ms * pxPerMs - anchor.px);
        viewport.scrollLeft = next;
        setScrollLeft(next);
    }, [pxPerMs]);

    useEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport || dragRef.current) return;
        const x = positionMs * pxPerMs;
        const left = viewport.scrollLeft;
        if (x < left || x > left + width) {
            const next = Math.max(0, x - width * 0.1);
            viewport.scrollLeft = next;
            setScrollLeft(next);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [positionMs]);

    useEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport) return undefined;
        const onWheel = (event) => {
            const state = live.current;
            if (state.disabled) return;
            if (event.ctrlKey) {
                event.preventDefault();
                const rect = viewport.getBoundingClientRect();
                const px = event.clientX - rect.left;
                const next = Math.min(Math.max(state.zoom * Math.exp(-event.deltaY * 0.01), 1), state.maxZoom);
                anchorRef.current = {ms: (viewport.scrollLeft + px) / state.pxPerMs, px};
                state.onZoomChange?.(next);
                return;
            }
            if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
                event.preventDefault();
                viewport.scrollLeft += event.deltaY;
            }
        };
        viewport.addEventListener('wheel', onWheel, {passive: false});
        return () => viewport.removeEventListener('wheel', onWheel);
    }, []);

    const zoomBy = useCallback((factor) => {
        const state = live.current;
        const viewport = viewportRef.current;
        const px = Math.min(Math.max(state.positionMs * state.pxPerMs - (viewport?.scrollLeft || 0), 0), state.width);
        anchorRef.current = {ms: state.positionMs, px};
        state.onZoomChange?.(Math.min(Math.max(state.zoom * factor, 1), state.maxZoom));
    }, []);

    useImperativeHandle(ref, () => ({
        zoomIn: () => zoomBy(ZOOM_BUTTON_FACTOR),
        zoomOut: () => zoomBy(1 / ZOOM_BUTTON_FACTOR),
    }), [zoomBy]);

    const seekFromEvent =(event) => {
        const rect = trackRef.current.getBoundingClientRect();
        const ms = (event.clientX - rect.left) / pxPerMs;
        onSeek?.(Math.round(Math.min(Math.max(ms, 0), safeDuration)));
    };

    const onTrackPointerDown = (event) => {
        if (disabled) return;
        seekingRef.current = true;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        seekFromEvent(event);
    };

    const onTrackPointerMove = (event) => {
        if (seekingRef.current && !disabled) seekFromEvent(event);
    };

    const onTrackPointerUp = (event) => {
        seekingRef.current = false;
        event.currentTarget.releasePointerCapture?.(event.pointerId);
    };

    const targetsFor = (index) => {
        const targets = [positionMs];
        segments.forEach((segment, i) => {
            if (i === index) return;
            const {start, end} = segmentBounds(segment);
            if (end > start) targets.push(start, end);
        });
        return targets;
    };

    const onBlockPointerDown = (event, index) => {
        event.stopPropagation();
        if (disabled) return;
        const target = event.target;
        let mode = 'move';
        if (target.classList?.contains('is-start')) mode = 'start';
        else if (target.classList?.contains('is-end')) mode = 'end';
        event.currentTarget.setPointerCapture?.(event.pointerId);
        dragRef.current = {index, mode, startX: event.clientX, segment: segments[index], moved: false, last: null};
    };

    const onBlockPointerMove = (event) => {
        const drag = dragRef.current;
        if (!drag || disabled) return;
        event.stopPropagation();
        const dx = event.clientX - drag.startX;
        if (!drag.moved) {
            if (Math.abs(dx) < 1) return;
            drag.moved = true;
            onDragStart?.();
        }
        const deltaMs = dx / pxPerMs;
        const targets = targetsFor(drag.index);
        let result = applyDrag(drag.segment, drag.mode, deltaMs, safeDuration);
        if (drag.mode === 'start') {
            const snapped = snap(result.startOffsetMs, targets, SNAP_TOLERANCE_PX, pxPerMs);
            result = applyDrag(drag.segment, 'start', snapped - Number(drag.segment.startOffsetMs || 0), safeDuration);
        } else if (drag.mode === 'end') {
            const snapped = snap(result.endOffsetMs, targets, SNAP_TOLERANCE_PX, pxPerMs);
            result = applyDrag(drag.segment, 'end', snapped - Number(drag.segment.endOffsetMs || 0), safeDuration);
        } else {
            const ds = snap(result.startOffsetMs, targets, SNAP_TOLERANCE_PX, pxPerMs) - result.startOffsetMs;
            const de = snap(result.endOffsetMs, targets, SNAP_TOLERANCE_PX, pxPerMs) - result.endOffsetMs;
            const shift = ds !== 0 && (de === 0 || Math.abs(ds) <= Math.abs(de)) ? ds : de;
            if (shift !== 0) result = applyDrag(drag.segment, 'move', deltaMs + shift, safeDuration);
        }
        if (!drag.last || drag.last.startOffsetMs !== result.startOffsetMs || drag.last.endOffsetMs !== result.endOffsetMs) {
            drag.last = result;
            onSegmentChange?.(drag.index, result);
        }
    };

    const onBlockPointerUp = (event) => {
        const drag = dragRef.current;
        if (!drag) return;
        event.stopPropagation();
        dragRef.current = null;
        event.currentTarget.releasePointerCapture?.(event.pointerId);
        if (disabled) return;
        if (Math.abs(event.clientX - drag.startX) < CLICK_THRESHOLD_PX) onSelect?.(drag.index);
    };

    const ticks = useMemo(() => {
        const {major, minor} = tickStep(pxPerMs, fps);
        const from = Math.max(0, scrollLeft / pxPerMs);
        const to = Math.min(safeDuration, (scrollLeft + width) / pxPerMs);
        const result = [];
        const first = Math.ceil(from / minor - 1e-9);
        const last = Math.floor(to / minor + 1e-9);
        for (let i = first; i <= last && result.length < 600; i++) {
            const ms = i * minor;
            const ratio = ms / major;
            const isMajor = Math.abs(ratio - Math.round(ratio)) < 1e-6;
            result.push({ms, isMajor, label: isMajor ? ruleLabel(ms, major) : null});
        }
        return result;
    }, [pxPerMs, fps, scrollLeft, width, safeDuration]);

    return (
        <div className={`cut-timeline${disabled ? ' is-disabled' : ''}`} data-testid="cut-timeline">
            <div className="cut-timeline-toolbar">
                <button
                    type="button"
                    className="btn btn-sm cut-timeline-play"
                    aria-label={playing ? labels.stop : labels.play}
                    disabled={disabled}
                    onClick={() => onTogglePlay?.()}
                >{playing ? <IconPlayerStop size={16}/> : <IconPlayerPlay size={16}/>}</button>
                <div className="cut-timeline-time">
                    <span className="cut-timeline-timecode">{formatTimecode(positionMs)}</span>
                    <span className="cut-timeline-total">/ {formatTimecode(durationMs)}</span>
                    <span className="cut-timeline-frame">#{frameIndex(positionMs, fps)}</span>
                </div>
                <div className="cut-timeline-volume">
                    <button
                        type="button"
                        className="btn btn-sm cut-timeline-mute"
                        aria-label={muted ? labels.unmute : labels.mute}
                        aria-pressed={muted}
                        disabled={disabled}
                        onClick={() => onToggleMute?.()}
                    >{muted ? <IconVolumeOff size={16}/> : <IconVolume size={16}/>}</button>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={muted ? 0 : Math.round(volume * 100)}
                        aria-label={labels.volume}
                        title={labels.volume}
                        disabled={disabled}
                        onChange={(event) => onVolumeChange?.(Number(event.target.value) / 100)}
                    />
                </div>
                <div className="cut-timeline-zoom">
                    <button type="button" className="btn btn-sm" aria-label={labels.zoomOut} disabled={disabled || effectiveZoom <= 1} onClick={() => zoomBy(1 / ZOOM_BUTTON_FACTOR)}>−</button>
                    <button type="button" className="btn btn-sm" aria-label={labels.zoomIn} disabled={disabled || effectiveZoom >= maxZoom} onClick={() => zoomBy(ZOOM_BUTTON_FACTOR)}>+</button>
                    <button type="button" className="btn btn-sm" aria-label={labels.zoomFit} disabled={disabled} onClick={() => onZoomChange?.(1)}>⤢</button>
                </div>
            </div>
            <div
                ref={viewportRef}
                className="cut-timeline-viewport"
                onScroll={(event) => setScrollLeft(event.currentTarget.scrollLeft)}
            >
                <div
                    ref={trackRef}
                    className="cut-timeline-track"
                    data-testid="cut-timeline-track"
                    style={{width: trackWidth}}
                    onPointerDown={onTrackPointerDown}
                    onPointerMove={onTrackPointerMove}
                    onPointerUp={onTrackPointerUp}
                    onPointerCancel={onTrackPointerUp}
                >
                    <div className="cut-timeline-ruler">
                        {ticks.map((tick) => (
                            <div key={tick.ms} className={`cut-timeline-tick${tick.isMajor ? ' is-major' : ''}`} style={{left: tick.ms * pxPerMs}}>
                                {tick.label && <span className="cut-timeline-tick-label">{tick.label}</span>}
                            </div>
                        ))}
                    </div>
                    <div className="cut-timeline-segments">
                        {segments.map((segment, index) => {
                            const {start, end} = segmentBounds(segment);
                            if (end <= start) return null;
                            return (
                                <button
                                    key={index}
                                    type="button"
                                    className={`cut-timeline-block${selected === index ? ' is-selected' : ''}`}
                                    aria-label={labels.segment ? labels.segment(index + 1) : undefined}
                                    disabled={disabled}
                                    style={{left: start * pxPerMs, width: (end - start) * pxPerMs}}
                                    onPointerDown={(event) => onBlockPointerDown(event, index)}
                                    onPointerMove={onBlockPointerMove}
                                    onPointerUp={onBlockPointerUp}
                                    onPointerCancel={onBlockPointerUp}
                                >
                                    <span className="cut-timeline-handle is-start"/>
                                    {index + 1}
                                    <span className="cut-timeline-handle is-end"/>
                                </button>
                            );
                        })}
                    </div>
                    <div className="cut-timeline-playhead" style={{left: positionMs * pxPerMs}}/>
                </div>
            </div>
        </div>
    );
}
