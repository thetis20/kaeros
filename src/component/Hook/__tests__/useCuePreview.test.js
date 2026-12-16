import { act, renderHook } from '@testing-library/react';
import useCuePreview from '../useCuePreview';

let audios;

class FakeAudio {
    constructor() {
        this.listeners = {};
        this.currentTime = 0;
        this.calls = [];
        this.pause = jest.fn(() => {
            this.calls.push('pause');
            if (this.pendingPlay) this.pendingPlay.reject(new DOMException('aborted', 'AbortError'));
        });
        this.play = jest.fn(() => {
            this.calls.push('play');
            return new Promise((resolve, reject) => { this.pendingPlay = {resolve, reject}; });
        });
        this.setSinkId = jest.fn(() => {
            this.calls.push('setSinkId');
            return Promise.resolve();
        });
        audios.push(this);
    }
    set src(value) { this.calls.push('src'); this._src = value; }
    get src() { return this._src; }
    removeAttribute(name) { if (name === 'src') this._src = undefined; }
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || new Set()).add(fn); }
    removeEventListener(type, fn) { if (this.listeners[type]) this.listeners[type].delete(fn); }
    emit(type) { [...(this.listeners[type] || [])].forEach((fn) => fn(new Event(type))); }
    listenerCount() { return Object.values(this.listeners).reduce((n, s) => n + s.size, 0); }
}

const USB = {deviceId: 'usb', label: 'USB'};
const OTHER = {deviceId: 'other', label: 'Other'};
const trackA = {id: 'a', src: '/music/a.mp3', startOffsetMs: 250};
const trackB = {id: 'b', src: '/music/b.mp3'};

async function flush() {
    await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

function setup(initial = {outputs: [USB, OTHER], selectedId: 'usb'}) {
    const refresh = jest.fn(() => Promise.resolve(initial.outputs));
    const hook = renderHook((props) => useCuePreview({refresh, ...props}), {initialProps: initial});
    return {...hook, refresh, audio: () => audios[0]};
}

async function start(h, track = trackA) {
    await act(async () => { h.result.current.toggle(track); });
    await flush();
}

describe('useCuePreview', () => {
    beforeEach(() => {
        audios = [];
        global.Audio = FakeAudio;
    });

    it('sets the sink before the src and starts at the start offset', async () => {
        const h = setup();
        await start(h);
        const audio = h.audio();
        expect(audio.setSinkId).toHaveBeenCalledWith('usb');
        expect(audio.calls.indexOf('setSinkId')).toBeLessThan(audio.calls.indexOf('src'));
        expect(audio.src).toBe('file:///music/a.mp3');
        expect(h.result.current.previewId).toBe('a');

        act(() => audio.emit('loadedmetadata'));
        expect(audio.currentTime).toBe(0.25);
        expect(audio.play).toHaveBeenCalledTimes(1);
    });

    it('refreshes the list before touching the sink', async () => {
        const h = setup();
        await start(h);
        expect(h.refresh).toHaveBeenCalledTimes(1);
    });

    it('sets previewId as soon as the request starts and a second click cancels', async () => {
        const h = setup();
        act(() => { h.result.current.toggle(trackA); });
        expect(h.result.current.previewId).toBe('a');
        await act(async () => { h.result.current.toggle(trackA); });
        await flush();
        expect(h.result.current.previewId).toBeNull();
        expect(h.result.current.error).toBe(false);
        expect(audios.length === 0 || audios[0].play.mock.calls.length === 0).toBe(true);
    });

    it('does not play and flags an error when setSinkId rejects', async () => {
        const h = setup();
        global.Audio = class extends FakeAudio {
            constructor() {
                super();
                this.setSinkId = jest.fn(() => Promise.reject(new Error('NotAllowed')));
            }
        };
        await start(h);
        const audio = h.audio();
        expect(audio.play).not.toHaveBeenCalled();
        expect(audio.src).toBeUndefined();
        expect(h.result.current.error).toBe(true);
        expect(h.result.current.previewId).toBeNull();
    });

    it('flags an error when play rejects, and resets it on the next toggle', async () => {
        const h = setup();
        await start(h);
        const audio = h.audio();
        act(() => audio.emit('loadedmetadata'));
        await act(async () => { audio.pendingPlay.reject(new Error('NotSupported')); });
        await flush();
        expect(h.result.current.error).toBe(true);
        expect(h.result.current.previewId).toBeNull();

        await start(h, trackB);
        expect(h.result.current.error).toBe(false);
    });

    it('flags an error when the media fails to load', async () => {
        const h = setup();
        await start(h);
        act(() => h.audio().emit('error'));
        expect(h.result.current.error).toBe(true);
        expect(h.result.current.previewId).toBeNull();
    });

    it('plays only B when A is replaced while loading', async () => {
        const h = setup();
        await act(async () => {
            h.result.current.toggle(trackA);
            h.result.current.toggle(trackB);
        });
        await flush();
        const audio = h.audio();
        expect(audio.src).toBe('file:///music/b.mp3');
        expect(h.result.current.previewId).toBe('b');
        act(() => audio.emit('loadedmetadata'));
        expect(audio.play).toHaveBeenCalledTimes(1);
    });

    it('replaces the playing track when another one is toggled', async () => {
        const h = setup();
        await start(h);
        await start(h, trackB);
        expect(h.audio().src).toBe('file:///music/b.mp3');
        expect(h.result.current.previewId).toBe('b');
    });

    it('stops the previewed track when it is toggled again, without error', async () => {
        const h = setup();
        await start(h);
        const audio = h.audio();
        act(() => audio.emit('loadedmetadata'));
        await act(async () => { h.result.current.toggle(trackA); });
        await flush();
        expect(audio.pause).toHaveBeenCalled();
        expect(audio.src).toBeUndefined();
        expect(audio.listenerCount()).toBe(0);
        expect(h.result.current.previewId).toBeNull();
        expect(h.result.current.error).toBe(false);
    });

    it('ignores the AbortError of a pending play() on an intentional stop', async () => {
        const h = setup();
        await start(h);
        const audio = h.audio();
        act(() => audio.emit('loadedmetadata'));
        await act(async () => { h.result.current.stop(); });
        await flush();
        expect(h.result.current.error).toBe(false);
        expect(h.result.current.previewId).toBeNull();
    });

    it('clears previewId when the track ends naturally', async () => {
        const h = setup();
        await start(h);
        act(() => h.audio().emit('ended'));
        expect(h.result.current.previewId).toBeNull();
        expect(h.result.current.error).toBe(false);
    });

    it('stops at the end offset', async () => {
        const h = setup();
        await start(h, {...trackA, endOffsetMs: 4000});
        const audio = h.audio();
        audio.currentTime = 4;
        act(() => audio.emit('timeupdate'));
        expect(audio.pause).toHaveBeenCalled();
        expect(h.result.current.previewId).toBeNull();
    });

    it('stops when the selected output is removed from outputs', async () => {
        const h = setup();
        await start(h);
        const audio = h.audio();
        h.rerender({outputs: [OTHER], selectedId: 'usb'});
        expect(audio.pause).toHaveBeenCalled();
        expect(h.result.current.previewId).toBeNull();
    });

    it('stops when the selection becomes null (output became the default)', async () => {
        const h = setup();
        await start(h);
        h.rerender({outputs: [OTHER], selectedId: null});
        expect(h.audio().pause).toHaveBeenCalled();
        expect(h.result.current.previewId).toBeNull();
        expect(h.result.current.error).toBe(false);
    });

    it('stops when another output is selected', async () => {
        const h = setup();
        await start(h);
        h.rerender({outputs: [USB, OTHER], selectedId: 'other'});
        expect(h.audio().pause).toHaveBeenCalled();
        expect(h.result.current.previewId).toBeNull();
    });

    it('stops a preview that is still loading when the selection changes', async () => {
        const h = setup();
        act(() => { h.result.current.toggle(trackA); });
        h.rerender({outputs: [USB, OTHER], selectedId: null});
        await flush();
        expect(h.result.current.previewId).toBeNull();
        expect(audios.length === 0 || audios[0].play.mock.calls.length === 0).toBe(true);
    });

    it('plays nothing and flags an error when nothing is selected', async () => {
        const h = setup({outputs: [USB], selectedId: null});
        await start(h);
        expect(audios.length === 0 || audios[0].setSinkId.mock.calls.length === 0).toBe(true);
        expect(h.result.current.error).toBe(true);
        expect(h.result.current.previewId).toBeNull();
    });

    it('plays nothing and flags an error when the selection vanished from the fresh list', async () => {
        const h = setup();
        h.refresh.mockImplementation(() => Promise.resolve([OTHER]));
        await start(h);
        expect(audios.length === 0 || audios[0].setSinkId.mock.calls.length === 0).toBe(true);
        expect(h.result.current.error).toBe(true);
        expect(h.result.current.previewId).toBeNull();
    });

    it('never falls back to the default output when setSinkId is unavailable', async () => {
        const h = setup();
        global.Audio = class extends FakeAudio {
            constructor() { super(); this.setSinkId = undefined; }
        };
        await start(h);
        expect(h.audio().play).not.toHaveBeenCalled();
        expect(h.audio().src).toBeUndefined();
        expect(h.result.current.error).toBe(true);
    });

    it('pauses on unmount and updates no state afterwards', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        const h = setup();
        await start(h);
        const audio = h.audio();
        act(() => audio.emit('loadedmetadata'));
        h.unmount();
        await flush();
        expect(audio.pause).toHaveBeenCalled();
        expect(audio.listenerCount()).toBe(0);
        expect(errorSpy).not.toHaveBeenCalled();
        errorSpy.mockRestore();
    });
});
