import {probeAll} from './mediaProbe';

export const MEDIA_ERROR_CODES = [
    'no-source',
    'missing',
    'unreadable',
    'not-a-file',
    'empty',
    'decode-failed',
    'timeout',
    'check-failed',
];

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg', 'avif'];
const AUDIO_EXTENSIONS = ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac'];

export function messageKeyFor(code) {
    return `mediaCheck.error.${code}`;
}

export function issueName(issue, t) {
    if (issue.kind === 'theme') {
        return t('mediaCheck.themeName', {name: issue.name, role: t(`mediaCheck.themeRole.${issue.role}`)});
    }
    return issue.role === 'reveal' ? t('mediaCheck.revealName', {name: issue.name}) : issue.name;
}

export function hasIssues(results) {
    return results.some((result) => result.code !== 'ok');
}

function extensionOf(name) {
    if (!name) return '';
    const match = /\.([^./]+)$/.exec(name);
    return match ? match[1].toLowerCase() : '';
}

// Best-effort guess of which kind of <element> should decode this entry when the
// caller (mediaCheckWorkflow) didn't hand us a step type directly - it only knows
// 'step' vs 'audio'. Falls back to 'video', the safest default for unknown step media.
function probeTypeFor(entry) {
    if (entry.type === 'image') return 'image';
    if (entry.type === 'audio') return 'audio';
    if (entry.type === 'video' || entry.type === 'dubbing-video') return 'video';
    if (entry.kind === 'audio') return 'audio';
    if (entry.kind === 'theme') return 'image';

    const ext = extensionOf(entry.src || entry.file?.name);
    if (IMAGE_EXTENSIONS.includes(ext)) return 'image';
    if (AUDIO_EXTENSIONS.includes(ext)) return 'audio';
    return 'video';
}

export async function checkWorkflowMedia(workflowId) {
    const entries = await window.electronAPI.mediaCheckWorkflow(workflowId);

    const toProbe = entries
        .filter((entry) => entry.code === 'ok')
        .map((entry) => ({...entry, type: probeTypeFor(entry)}));

    const probed = await probeAll(toProbe);
    const probedById = new Map(probed.map((result) => [result.id, result]));

    return entries.map((entry) => probedById.get(entry.id) || entry);
}