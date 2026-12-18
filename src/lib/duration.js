const STEP_MS = 15000;

export function extractDurationMs({startOffsetMs, endOffsetMs} = {}, mediaDurationMs) {
    if (!Number.isFinite(mediaDurationMs) || mediaDurationMs <= 0) return null;
    const hasEnd = endOffsetMs !== undefined && endOffsetMs !== null && endOffsetMs !== '';
    const endMs = hasEnd ? Math.min(Number(endOffsetMs), mediaDurationMs) : mediaDurationMs;
    const ms = endMs - (Number(startOffsetMs) || 0);
    return Number.isFinite(ms) && ms > 0 ? ms : null;
}

export function formatRoundedDuration(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return null;
    const totalSec = Math.max(STEP_MS, Math.round(ms / STEP_MS) * STEP_MS) / 1000;
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    if (min === 0) return `${sec}s`;
    if (sec === 0) return `${min}min`;
    return `${min}min${sec}`;
}

function isBlank(v) {
    return v === undefined || v === null || v === '';
}

export function splitMs(value) {
    if (isBlank(value) || !Number.isFinite(Number(value))) return {min: '', sec: '', ms: ''};
    const total = Math.max(0, Math.round(Number(value)));
    return {
        min: String(Math.floor(total / 60000)),
        sec: String(Math.floor((total % 60000) / 1000)),
        ms: String(total % 1000),
    };
}

export function joinMs({min, sec, ms} = {}) {
    if (isBlank(min) && isBlank(sec) && isBlank(ms)) return '';
    return (Number(min) || 0) * 60000 + (Number(sec) || 0) * 1000 + (Number(ms) || 0);
}

export function formatMs(value) {
    const {min, sec, ms} = splitMs(value);
    if (min === '') return '0:00.000';
    return `${min}:${sec.padStart(2, '0')}.${ms.padStart(3, '0')}`;
}

export function formatTimecode(value) {
    const {min, sec, ms} = splitMs(value);
    if (min === '') return '';
    return `${min.padStart(2, '0')}:${sec.padStart(2, '0')}.${ms.padStart(3, '0')}`;
}

const TIMECODE = /^(?:(\d+):)?(\d+)(?:\.(\d{0,3}))?$/;

export function parseTimecode(text) {
    const trimmed = String(text ?? '').trim();
    if (trimmed === '') return '';
    const match = TIMECODE.exec(trimmed);
    if (!match) return null;
    const [, min, sec, frac] = match;
    const seconds = Number(sec);
    if (min !== undefined && seconds >= 60) return null;
    const ms = frac ? Number(frac.padEnd(3, '0')) : 0;
    return (Number(min) || 0) * 60000 + seconds * 1000 + ms;
}

function isUnset(v) {
    return v === undefined || v === null || v === '';
}

export function segmentsDurationMs(segments, mediaDurationMs) {
    if (!Array.isArray(segments) || segments.length === 0) return null;
    const hasMedia = Number.isFinite(mediaDurationMs) && mediaDurationMs > 0;
    let total = 0;
    for (const segment of segments) {
        const endMs = isUnset(segment.endOffsetMs) ? (hasMedia ? mediaDurationMs : NaN) : Number(segment.endOffsetMs);
        const ms = endMs - (Number(segment.startOffsetMs) || 0);
        if (!Number.isFinite(ms) || ms <= 0) return null;
        total += ms;
    }
    return total;
}

// Returns the error keys of one segment ({start, end, fade}) -- empty when valid.
export function segmentErrors(segment, mediaDurationMs) {
    const errors = {};
    const start = Number(segment?.startOffsetMs);
    const end = Number(segment?.endOffsetMs);
    const fadeIn = Number(segment?.fadeInMs ?? 0);
    const fadeOut = Number(segment?.fadeOutMs ?? 0);
    if (isUnset(segment?.startOffsetMs) || !Number.isInteger(start) || start < 0) {
        errors.start = 'start';
    }
    if (isUnset(segment?.endOffsetMs) || !Number.isInteger(end) || end <= (Number.isInteger(start) ? start : 0)) {
        errors.end = 'end';
    } else if (Number.isFinite(mediaDurationMs) && mediaDurationMs > 0 && end > mediaDurationMs) {
        errors.end = 'endTooLate';
    }
    if (!Number.isInteger(fadeIn) || fadeIn < 0 || !Number.isInteger(fadeOut) || fadeOut < 0) {
        errors.fade = 'fade';
    } else if (!errors.start && !errors.end && fadeIn + fadeOut > end - start) {
        errors.fade = 'fadeSum';
    }
    return errors;
}
