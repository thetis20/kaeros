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
