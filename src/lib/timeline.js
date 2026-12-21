const TICK_CANDIDATES = [100, 200, 500, 1000, 2000, 5000, 10000, 15000, 30000, 60000, 120000, 300000, 600000];
const MAJOR_MIN_PX = 80;
const MINOR_MIN_PX = 8;

export function msToPx(ms, pxPerMs) {
    return ms * pxPerMs;
}

export function pxToMs(px, pxPerMs) {
    return px / pxPerMs;
}

export function frameMs(fps = 25) {
    return 1000 / fps;
}

export function stepFrames(ms, n, fps = 25) {
    const frame = frameMs(fps);
    const snapped = Math.round(ms / frame) * frame;
    return Math.max(0, Math.round(snapped + n * frame));
}

export function frameIndex(ms, fps = 25) {
    return Math.floor(ms / frameMs(fps));
}

export function tickStep(pxPerMs, fps = 25) {
    const frame = frameMs(fps);
    const candidates = [frame, ...TICK_CANDIDATES.filter((c) => c > frame)];
    const major = candidates.find((c) => c * pxPerMs >= MAJOR_MIN_PX) ?? candidates[candidates.length - 1];
    let minor = major;
    for (const divisor of [5, 2]) {
        const sub = major / divisor;
        if (sub >= frame && sub * pxPerMs >= MINOR_MIN_PX) {
            minor = sub;
            break;
        }
    }
    return {major, minor};
}

export function snap(ms, targets, tolerancePx, pxPerMs) {
    const toleranceMs = tolerancePx / pxPerMs;
    let best = ms;
    let bestDistance = Infinity;
    for (const target of targets) {
        if (!Number.isFinite(target)) continue;
        const distance = Math.abs(target - ms);
        if (distance <= toleranceMs && distance < bestDistance) {
            best = target;
            bestDistance = distance;
        }
    }
    return best;
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

export function applyDrag(segment, mode, deltaMs, durationMs, minMs = 100) {
    const start = Number(segment?.startOffsetMs) || 0;
    const end = segment?.endOffsetMs === '' || segment?.endOffsetMs == null ? durationMs : Number(segment.endOffsetMs);
    if (mode === 'start') {
        const next = clamp(start + deltaMs, 0, Math.max(0, end - minMs));
        return {startOffsetMs: Math.round(next), endOffsetMs: Math.round(end)};
    }
    if (mode === 'end') {
        const next = clamp(end + deltaMs, Math.min(start + minMs, durationMs), durationMs);
        return {startOffsetMs: Math.round(start), endOffsetMs: Math.round(next)};
    }
    const length = end - start;
    const nextStart = clamp(start + deltaMs, 0, Math.max(0, durationMs - length));
    return {startOffsetMs: Math.round(nextStart), endOffsetMs: Math.round(nextStart + length)};
}

export function formatTimecode(ms) {
    const total = Math.max(0, Math.round(Number(ms) || 0));
    const hours = Math.floor(total / 3600000);
    const minutes = Math.floor((total % 3600000) / 60000);
    const seconds = Math.floor((total % 60000) / 1000);
    const millis = total % 1000;
    const pad = (n, size = 2) => String(n).padStart(size, '0');
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${pad(millis, 3)}`;
}
