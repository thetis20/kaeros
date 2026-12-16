import { act, renderHook, waitFor } from '@testing-library/react';
import useAudioOutputs from '../useAudioOutputs';

const KEY = 'kaeros.previewOutput';

function out(deviceId, label, groupId = deviceId) {
    return {kind: 'audiooutput', deviceId, label, groupId};
}

const SPEAKERS_DEFAULT = [
    out('default', 'Default - Enceintes', 'g1'),
    out('spk', 'Enceintes', 'g1'),
];
const WITH_USB = [...SPEAKERS_DEFAULT, out('usb', 'Écouteurs USB', 'g2')];
const HEADPHONES_DEFAULT = [
    out('default', 'Default - Écouteurs USB', 'g2'),
    out('spk', 'Enceintes', 'g1'),
    out('usb', 'Écouteurs USB', 'g2'),
];

function mockDevices(initial) {
    const target = new EventTarget();
    const mediaDevices = {
        enumerateDevices: jest.fn(() => Promise.resolve(initial)),
        addEventListener: (...args) => target.addEventListener(...args),
        removeEventListener: jest.fn((...args) => target.removeEventListener(...args)),
    };
    Object.defineProperty(navigator, 'mediaDevices', {value: mediaDevices, configurable: true});
    return {
        mediaDevices,
        setDevices(list) { mediaDevices.enumerateDevices.mockImplementation(() => Promise.resolve(list)); },
        fire() { target.dispatchEvent(new Event('devicechange')); },
    };
}

describe('useAudioOutputs', () => {
    beforeEach(() => localStorage.clear());
    afterEach(() => { delete navigator.mediaDevices; });

    it('lists secondary outputs and selects the first one', async () => {
        mockDevices(WITH_USB);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.outputs).toHaveLength(1));
        expect(result.current.defaultLabel).toBe('Enceintes');
        expect(result.current.selectedId).toBe('usb');
    });

    it('never writes the automatic choice to localStorage', async () => {
        mockDevices(WITH_USB);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.selectedId).toBe('usb'));
        expect(localStorage.getItem(KEY)).toBeNull();
    });

    it('updates on devicechange (add then remove)', async () => {
        const dev = mockDevices(SPEAKERS_DEFAULT);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.defaultLabel).toBe('Enceintes'));
        expect(result.current.outputs).toEqual([]);

        dev.setDevices(WITH_USB);
        act(() => dev.fire());
        await waitFor(() => expect(result.current.outputs).toHaveLength(1));

        dev.setDevices(SPEAKERS_DEFAULT);
        act(() => dev.fire());
        await waitFor(() => expect(result.current.outputs).toEqual([]));
        expect(result.current.selectedId).toBeNull();
    });

    it('removes the devicechange listener on unmount', async () => {
        const dev = mockDevices(WITH_USB);
        const { result, unmount } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.outputs).toHaveLength(1));
        unmount();
        expect(dev.mediaDevices.removeEventListener).toHaveBeenCalledWith('devicechange', expect.any(Function));
    });

    it('restores the remembered output by id', async () => {
        localStorage.setItem(KEY, JSON.stringify({deviceId: 'usb2', label: 'Autre'}));
        mockDevices([...WITH_USB, out('usb2', 'Autre', 'g3')]);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.outputs).toHaveLength(2));
        expect(result.current.selectedId).toBe('usb2');
    });

    it('restores the remembered output by label when the id changed', async () => {
        localStorage.setItem(KEY, JSON.stringify({deviceId: 'old', label: 'Autre'}));
        mockDevices([...WITH_USB, out('new', 'Autre', 'g3')]);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.outputs).toHaveLength(2));
        expect(result.current.selectedId).toBe('new');
    });

    it('selects nothing when the remembered output is the current default', async () => {
        localStorage.setItem(KEY, JSON.stringify({deviceId: 'usb', label: 'Écouteurs USB'}));
        mockDevices(HEADPHONES_DEFAULT);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.defaultLabel).toBe('Écouteurs USB'));
        expect(result.current.outputs.map((o) => o.deviceId)).toEqual(['spk']);
        expect(result.current.selectedId).toBeNull();
    });

    it('selects nothing when the remembered default is matched by label only', async () => {
        localStorage.setItem(KEY, JSON.stringify({deviceId: 'old-id', label: 'Écouteurs USB'}));
        mockDevices(HEADPHONES_DEFAULT);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.defaultLabel).toBe('Écouteurs USB'));
        expect(result.current.selectedId).toBeNull();
    });

    it('falls back to the first secondary when the remembered output is absent', async () => {
        localStorage.setItem(KEY, JSON.stringify({deviceId: 'gone', label: 'Disparu'}));
        mockDevices(WITH_USB);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.selectedId).toBe('usb'));
    });

    it('ignores invalid JSON in storage', async () => {
        localStorage.setItem(KEY, '{not json');
        mockDevices(WITH_USB);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.selectedId).toBe('usb'));
    });

    it('select() remembers the choice', async () => {
        mockDevices([...WITH_USB, out('usb2', 'Autre', 'g3')]);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.outputs).toHaveLength(2));
        act(() => result.current.select('usb2'));
        expect(result.current.selectedId).toBe('usb2');
        expect(JSON.parse(localStorage.getItem(KEY))).toEqual({deviceId: 'usb2', label: 'Autre'});
    });

    it('returns no outputs when mediaDevices is absent', async () => {
        delete navigator.mediaDevices;
        const { result } = renderHook(() => useAudioOutputs());
        await act(async () => { await result.current.refresh(); });
        expect(result.current.outputs).toEqual([]);
        expect(result.current.selectedId).toBeNull();
    });

    it('returns no outputs when enumerateDevices rejects', async () => {
        const dev = mockDevices(WITH_USB);
        dev.mediaDevices.enumerateDevices.mockImplementation(() => Promise.reject(new Error('denied')));
        const { result } = renderHook(() => useAudioOutputs());
        let list;
        await act(async () => { list = await result.current.refresh(); });
        expect(list).toEqual([]);
        expect(result.current.outputs).toEqual([]);
    });

    it('refresh() resolves with the fresh secondary list', async () => {
        const dev = mockDevices(SPEAKERS_DEFAULT);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.defaultLabel).toBe('Enceintes'));
        dev.setDevices(WITH_USB);
        let list;
        await act(async () => { list = await result.current.refresh(); });
        expect(list).toEqual([{deviceId: 'usb', label: 'Écouteurs USB'}]);
    });

    it('ignores out-of-order enumerate results', async () => {
        const dev = mockDevices(SPEAKERS_DEFAULT);
        const { result } = renderHook(() => useAudioOutputs());
        await waitFor(() => expect(result.current.defaultLabel).toBe('Enceintes'));

        let resolveSlow;
        dev.mediaDevices.enumerateDevices.mockImplementationOnce(
            () => new Promise((resolve) => { resolveSlow = resolve; }),
        );
        dev.setDevices(WITH_USB);
        let slow;
        act(() => { slow = result.current.refresh(); });
        // second call uses the default implementation (WITH_USB) and finishes first
        const fastDevices = [...WITH_USB, out('usb2', 'Autre', 'g3')];
        dev.mediaDevices.enumerateDevices.mockImplementationOnce(() => Promise.resolve(fastDevices));
        await act(async () => { await result.current.refresh(); });
        expect(result.current.outputs).toHaveLength(2);

        await act(async () => {
            resolveSlow(SPEAKERS_DEFAULT);
            await slow;
        });
        expect(result.current.outputs).toHaveLength(2);
    });
});
