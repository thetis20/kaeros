import '../../../lib/i18n';
import {render, screen, fireEvent, act} from '@testing-library/react';
import AudioController from '../AudioController';

describe('AudioController', () => {
    beforeEach(() => {
        window.electronAPI = {trackPlay: jest.fn(), trackEnd: jest.fn()};
    });

    function play(audio) {
        act(() => {
            document.dispatchEvent(new CustomEvent('audio-play', {detail: audio}));
        });
    }

    it('renders nothing when no audio is playing', () => {
        render(<AudioController/>);
        expect(screen.queryByText(/./)).toBeNull();
    });

    it('shows a playing audio and notifies the main process', () => {
        render(<AudioController/>);
        play({id: 'a1', name: 'Track One', src: '/tmp/track1.mp3'});

        expect(screen.getByText('Track One')).toBeTruthy();
        expect(window.electronAPI.trackPlay).toHaveBeenCalledWith('a1');
    });

    it('replaces an already-playing audio sharing the same id instead of duplicating it', () => {
        render(<AudioController/>);
        play({id: 'a1', name: 'Track One', src: '/tmp/track1.mp3'});
        play({id: 'a1', name: 'Track One Remastered', src: '/tmp/track1b.mp3'});

        expect(screen.getAllByText(/Track One/)).toHaveLength(1);
        expect(screen.getByText('Track One Remastered')).toBeTruthy();
    });

    it('stops an audio and notifies the main process when its stop button is clicked', () => {
        render(<AudioController/>);
        play({id: 'a1', name: 'Track One', src: '/tmp/track1.mp3'});

        fireEvent.click(screen.getByRole('button', {name: /stop/i}));

        expect(screen.queryByText('Track One')).toBeNull();
        expect(window.electronAPI.trackEnd).toHaveBeenCalledWith('a1');
    });

    it('seeks to the track startOffsetMs and plays once metadata is loaded', () => {
        render(<AudioController/>);
        play({id: 'a1', name: 'Track One', src: '/tmp/track1.mp3', startOffsetMs: 5000});

        const audioEl = document.querySelector('audio');
        const playSpy = jest.spyOn(audioEl, 'play').mockImplementation(() => Promise.resolve());
        fireEvent(audioEl, new Event('loadedmetadata'));

        expect(audioEl.currentTime).toBe(5);
        expect(playSpy).toHaveBeenCalled();
    });

    it('starts from the beginning when the track has no startOffsetMs', () => {
        render(<AudioController/>);
        play({id: 'a1', name: 'Track One', src: '/tmp/track1.mp3'});

        const audioEl = document.querySelector('audio');
        jest.spyOn(audioEl, 'play').mockImplementation(() => Promise.resolve());
        fireEvent(audioEl, new Event('loadedmetadata'));

        expect(audioEl.currentTime).toBe(0);
    });

    it('does not leave the play() promise unhandled when playback is interrupted by a pause', () => {
        render(<AudioController/>);
        play({id: 'a1', name: 'Track One', src: '/tmp/track1.mp3'});

        const audioEl = document.querySelector('audio');
        const rejectedPlayResult = {catch: jest.fn(() => rejectedPlayResult)};
        jest.spyOn(audioEl, 'play').mockReturnValue(rejectedPlayResult);

        fireEvent(audioEl, new Event('loadedmetadata'));

        expect(rejectedPlayResult.catch).toHaveBeenCalled();
    });

    it('stops an audio when an audio-end event is dispatched for it', () => {
        render(<AudioController/>);
        play({id: 'a1', name: 'Track One', src: '/tmp/track1.mp3'});

        act(() => {
            document.dispatchEvent(new CustomEvent('audio-end', {detail: {id: 'a1'}}));
        });

        expect(screen.queryByText('Track One')).toBeNull();
        expect(window.electronAPI.trackEnd).toHaveBeenCalledWith('a1');
    });

    describe('track controls', () => {
        const track = {id: 'a1', name: 'Track One', src: '/tmp/track1.mp3', startOffsetMs: 5000};

        beforeEach(() => {
            jest.useFakeTimers();
            jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockImplementation(function () {
                fireEvent(this, new Event('play'));
                return Promise.resolve();
            });
            jest.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(function () {
                fireEvent(this, new Event('pause'));
            });
        });

        afterEach(() => {
            jest.useRealTimers();
            jest.restoreAllMocks();
        });

        function startTrack(audio = track) {
            play(audio);
            const audioEls = document.querySelectorAll('audio');
            const audioEl = audioEls[audioEls.length - 1];
            fireEvent(audioEl, new Event('loadedmetadata'));
            return audioEl;
        }

        function advance(ms) {
            act(() => {
                jest.advanceTimersByTime(ms);
            });
        }

        const button = (name) => screen.getByRole('button', {name});

        it('pauses and resumes the track', () => {
            render(<AudioController/>);
            startTrack();
            window.HTMLMediaElement.prototype.play.mockClear();

            fireEvent.click(button('Pause'));
            expect(window.HTMLMediaElement.prototype.pause).toHaveBeenCalled();

            fireEvent.click(button('Reprendre'));
            expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
            expect(button('Pause')).toBeTruthy();
        });

        it('restarts at startOffsetMs at the end of a looping track without ending it', () => {
            render(<AudioController/>);
            const audioEl = startTrack();

            fireEvent.click(button('Lire en boucle'));
            expect(button('Lire en boucle').getAttribute('aria-pressed')).toBe('true');
            audioEl.currentTime = 30;
            fireEvent(audioEl, new Event('ended'));

            expect(audioEl.currentTime).toBe(5);
            expect(window.electronAPI.trackEnd).not.toHaveBeenCalled();
        });

        it('stops the track at the end when loop is off', () => {
            render(<AudioController/>);
            const audioEl = startTrack();

            fireEvent(audioEl, new Event('ended'));

            expect(window.electronAPI.trackEnd).toHaveBeenCalledTimes(1);
            expect(window.electronAPI.trackEnd).toHaveBeenCalledWith('a1');
        });

        it('applies the volume to the right track when two are playing', () => {
            render(<AudioController/>);
            const first = startTrack();
            const second = startTrack({id: 'a2', name: 'Track Two', src: '/tmp/track2.mp3'});

            const sliders = screen.getAllByRole('slider', {name: 'Volume'});
            fireEvent.change(sliders[1], {target: {value: '40'}});

            expect(second.volume).toBeCloseTo(0.4);
            expect(first.volume).toBe(1);
        });

        it('fades out to half volume at 2.5 s and ends the track at 5 s', () => {
            render(<AudioController/>);
            const audioEl = startTrack();

            fireEvent.click(button('Fondu 5 s'));
            advance(2500);
            expect(audioEl.volume).toBeCloseTo(0.5, 1);
            expect(window.electronAPI.trackEnd).not.toHaveBeenCalled();

            advance(2500);
            expect(window.electronAPI.trackEnd).toHaveBeenCalledTimes(1);
            expect(window.electronAPI.trackEnd).toHaveBeenCalledWith('a1');
        });

        it('cancels the fade with a second click and restores the volume', () => {
            render(<AudioController/>);
            const audioEl = startTrack();

            fireEvent.click(button('Fondu 5 s'));
            advance(2000);
            fireEvent.click(button('Annuler le fondu'));
            advance(10000);

            expect(audioEl.volume).toBe(1);
            expect(screen.getByRole('slider', {name: 'Volume'}).value).toBe('100');
            expect(window.electronAPI.trackEnd).not.toHaveBeenCalled();
        });

        it('cancels the fade and restores the volume when paused', () => {
            render(<AudioController/>);
            const audioEl = startTrack();

            fireEvent.click(button('Fondu 5 s'));
            advance(2000);
            fireEvent.click(button('Pause'));
            advance(10000);

            expect(audioEl.volume).toBe(1);
            expect(window.electronAPI.trackEnd).not.toHaveBeenCalled();
        });

        it('cancels the fade and keeps the new value when the slider moves', () => {
            render(<AudioController/>);
            const audioEl = startTrack();

            fireEvent.click(button('Fondu 5 s'));
            advance(2000);
            fireEvent.change(screen.getByRole('slider', {name: 'Volume'}), {target: {value: '70'}});
            advance(10000);

            expect(audioEl.volume).toBeCloseTo(0.7);
            expect(window.electronAPI.trackEnd).not.toHaveBeenCalled();
        });

        it('keeps fading when a looping track restarts during the fade', () => {
            render(<AudioController/>);
            const audioEl = startTrack();

            fireEvent.click(button('Lire en boucle'));
            fireEvent.click(button('Fondu 5 s'));
            advance(2000);
            fireEvent(audioEl, new Event('ended'));
            advance(3000);

            expect(window.electronAPI.trackEnd).toHaveBeenCalledTimes(1);
        });

        it('disables the fade button while the track is paused', () => {
            render(<AudioController/>);
            startTrack();

            fireEvent.click(button('Pause'));

            expect(button('Fondu 5 s').disabled).toBe(true);
        });

        it('sends a single trackEnd when stopped during a fade', () => {
            render(<AudioController/>);
            startTrack();

            fireEvent.click(button('Fondu 5 s'));
            advance(1000);
            fireEvent.click(button('stop'));
            advance(10000);

            expect(window.electronAPI.trackEnd).toHaveBeenCalledTimes(1);
        });
    });
});
