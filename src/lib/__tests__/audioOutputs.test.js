import { splitOutputs } from '../audioOutputs';

function out(deviceId, label, groupId = deviceId) {
    return {kind: 'audiooutput', deviceId, label, groupId};
}

describe('splitOutputs', () => {
    it('returns no secondary output when there is a single physical output', () => {
        const result = splitOutputs([out('default', 'Default - Enceintes', 'g1'), out('a', 'Enceintes', 'g1')]);
        expect(result.secondary).toEqual([]);
        expect(result.defaultLabel).toBe('Enceintes');
    });

    it('keeps the non-default output and strips the default prefix from defaultLabel', () => {
        const result = splitOutputs([
            out('default', 'Default - Enceintes', 'g1'),
            out('communications', 'Communications - Enceintes', 'g1'),
            out('a', 'Enceintes', 'g1'),
            out('b', 'Écouteurs USB', 'g2'),
        ]);
        expect(result.defaultLabel).toBe('Enceintes');
        expect(result.secondary).toEqual([{deviceId: 'b', label: 'Écouteurs USB'}]);
    });

    it('handles a localized default prefix', () => {
        const result = splitOutputs([
            out('default', 'Par défaut - Enceintes', 'g1'),
            out('a', 'Enceintes', 'g1'),
            out('b', 'Écouteurs USB', 'g2'),
        ]);
        expect(result.defaultLabel).toBe('Enceintes');
        expect(result.secondary.map((o) => o.deviceId)).toEqual(['b']);
    });

    it('prefers the longest matching label', () => {
        const result = splitOutputs([
            out('default', 'Default - Écouteurs externes (Built-in)', 'g1'),
            out('a', '(Built-in)', 'g3'),
            out('b', 'Écouteurs externes (Built-in)', 'g1'),
            out('c', 'Haut-parleurs MacBook Air (Built-in)', 'g2'),
        ]);
        expect(result.defaultLabel).toBe('Écouteurs externes (Built-in)');
        expect(result.secondary.map((o) => o.deviceId)).toEqual(['a', 'c']);
    });

    it('breaks ties between identical labels with the groupId', () => {
        const result = splitOutputs([
            out('default', 'Default - Casque', 'g2'),
            out('a', 'Casque', 'g1'),
            out('b', 'Casque', 'g2'),
        ]);
        expect(result.defaultId).toBe('b');
        expect(result.secondary).toEqual([{deviceId: 'a', label: 'Casque'}]);
    });

    it('hides everything when identical labels cannot be told apart', () => {
        const result = splitOutputs([
            out('default', 'Default - Casque', 'gx'),
            out('a', 'Casque', 'g1'),
            out('b', 'Casque', 'g2'),
        ]);
        expect(result).toEqual({defaultLabel: null, defaultId: null, secondary: []});
    });

    it('hides everything when labels are empty (no permission)', () => {
        const result = splitOutputs([out('default', ''), out('a', ''), out('b', '')]);
        expect(result.secondary).toEqual([]);
        expect(result.defaultLabel).toBeNull();
    });

    it('hides everything when there is no default entry', () => {
        expect(splitOutputs([out('a', 'Enceintes'), out('b', 'Casque')]).secondary).toEqual([]);
    });

    it('hides everything when no entry matches the default label', () => {
        const result = splitOutputs([out('default', 'Default - Enceintes'), out('a', 'Casque')]);
        expect(result.secondary).toEqual([]);
    });

    it('ignores inputs and non-array values', () => {
        const result = splitOutputs([
            out('default', 'Default - Enceintes', 'g1'),
            out('a', 'Enceintes', 'g1'),
            {kind: 'audioinput', deviceId: 'm', label: 'Micro', groupId: 'g9'},
            {kind: 'videoinput', deviceId: 'v', label: 'Camera', groupId: 'g8'},
        ]);
        expect(result.secondary).toEqual([]);
        expect(splitOutputs(undefined).secondary).toEqual([]);
    });

    it('excludes virtual outputs from secondary', () => {
        const result = splitOutputs([
            out('default', 'Default - Haut-parleurs MacBook Air (Built-in)', 'g1'),
            out('a', 'Haut-parleurs MacBook Air (Built-in)', 'g1'),
            out('v', 'Microsoft Teams Audio Device (Virtual)', 'g2'),
            out('h', 'Écouteurs externes (Built-in)', 'g3'),
        ]);
        expect(result.secondary).toEqual([{deviceId: 'h', label: 'Écouteurs externes (Built-in)'}]);
    });

    it('still identifies a virtual device as the default', () => {
        const result = splitOutputs([
            out('default', 'Default - Teams Audio (Virtual)', 'g1'),
            out('v', 'Teams Audio (Virtual)', 'g1'),
            out('h', 'Casque', 'g2'),
        ]);
        expect(result.defaultLabel).toBe('Teams Audio (Virtual)');
        expect(result.secondary).toEqual([{deviceId: 'h', label: 'Casque'}]);
    });
});
