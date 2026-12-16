const PSEUDO_IDS = ['default', 'communications'];
const VIRTUAL_SUFFIX = /\(Virtual\)\s*$/;
const DEFAULT_PREFIX_SEPARATOR = ' - ';

const EMPTY = {defaultLabel: null, defaultId: null, secondary: []};

// "Default - Speakers" (localized prefix) ends with the real device label; the
// separator check stops a short label from matching in the middle of a name.
function endsDefaultLabel(defaultLabel, label) {
    if (!label || !defaultLabel.endsWith(label)) return false;
    const prefix = defaultLabel.slice(0, defaultLabel.length - label.length);
    return prefix === '' || prefix.endsWith(DEFAULT_PREFIX_SEPARATOR);
}

function findDefaultDevice(defaultEntry, physical) {
    const candidates = physical.filter((d) => endsDefaultLabel(defaultEntry.label || '', d.label));
    if (candidates.length === 0) return null;

    const longest = Math.max(...candidates.map((d) => d.label.length));
    const best = candidates.filter((d) => d.label.length === longest);
    if (best.length === 1) return best[0];

    const sameGroup = best.filter((d) => d.groupId && d.groupId === defaultEntry.groupId);
    return sameGroup.length === 1 ? sameGroup[0] : null;
}

export function splitOutputs(devices) {
    const outputs = (Array.isArray(devices) ? devices : []).filter((d) => d && d.kind === 'audiooutput');
    const defaultEntry = outputs.find((d) => d.deviceId === 'default');
    if (!defaultEntry) return EMPTY;

    const physical = outputs.filter((d) => !PSEUDO_IDS.includes(d.deviceId));
    const defaultDevice = findDefaultDevice(defaultEntry, physical);
    if (!defaultDevice) return EMPTY;

    const secondary = physical
        .filter((d) => d.deviceId !== defaultDevice.deviceId)
        .filter((d) => d.label && !VIRTUAL_SUFFIX.test(d.label))
        .map((d) => ({deviceId: d.deviceId, label: d.label}));

    return {defaultLabel: defaultDevice.label, defaultId: defaultDevice.deviceId, secondary};
}
