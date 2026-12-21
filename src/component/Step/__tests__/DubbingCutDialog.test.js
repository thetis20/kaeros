import '../../../lib/i18n';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import DubbingCutDialog from '../DubbingCutDialog';
import {toFileUrl} from '../../../lib/mediaUrl';

const seg = (start, end) => ({startOffsetMs: start, endOffsetMs: end, fadeInMs: 1000, fadeOutMs: 1000});

function renderDialog(value = {}, props = {}) {
    const onValidate = jest.fn();
    const onClose = jest.fn();
    const utils = render(<DubbingCutDialog value={{id: 'step-1', src: '/a.mp4', segments: [seg(0, 5000)], ...value}} onValidate={onValidate} onClose={onClose} {...props}/>);
    return {onValidate, onClose, ...utils};
}

function loadMetadata(duration, currentTime = 0) {
    const video = document.querySelector('video');
    Object.defineProperty(video, 'duration', {value: duration, configurable: true});
    Object.defineProperty(video, 'currentTime', {value: currentTime, writable: true, configurable: true});
    fireEvent.loadedMetadata(video);
    return video;
}

describe('DubbingCutDialog', () => {
    beforeAll(() => {
        if (typeof window.PointerEvent === 'undefined' || new window.PointerEvent('pointerdown', {clientX: 5}).clientX !== 5) {
            window.PointerEvent = class PointerEvent extends window.MouseEvent {
                constructor(type, init = {}) {
                    super(type, init);
                    this.pointerId = init.pointerId ?? 1;
                }
            };
        }
    });

    beforeEach(() => {
        window.electronAPI = {
            dubbingCut: jest.fn().mockResolvedValue('/cut.mp4'),
            dubbingVideoInfo: jest.fn().mockResolvedValue({fps: 25}),
        };
    });

    it('shows one tab per segment, edits the first one and gives the total', () => {
        renderDialog({segments: [seg(0, 5000), seg(10000, 12000)]});
        expect(screen.getByLabelText('Afficher la séquence 1').getAttribute('aria-selected')).toBe('true');
        expect(screen.getByLabelText('Afficher la séquence 2')).toBeTruthy();
        expect(screen.getByText('Séquence 1')).toBeTruthy();
        expect(screen.queryByText('Séquence 2')).toBeNull();
        expect(screen.getByText('Durée totale : 0:07.000')).toBeTruthy();
    });

    it('switches the edited segment from a tab and seeks to its start', () => {
        renderDialog({segments: [seg(0, 5000), seg(10000, 12000)]});
        const video = loadMetadata(60);
        fireEvent.click(screen.getByLabelText('Afficher la séquence 2'));
        expect(screen.getByText('Séquence 2')).toBeTruthy();
        expect(document.querySelector('input[name="startOffsetMs.1"]').value).toBe('00:10.000');
        expect(video.currentTime).toBe(10);
    });

    it('draws the segments on the timeline and selects one on click', () => {
        renderDialog({segments: [seg(0, 6000), seg(30000, 60000)]});
        loadMetadata(60);
        const blocks = screen.getByTestId('cut-timeline').querySelectorAll('.cut-timeline-block');
        expect(blocks).toHaveLength(2);
        expect(parseFloat(blocks[1].style.left)).toBeCloseTo(parseFloat(blocks[1].style.width));
        fireEvent.pointerDown(blocks[1], {clientX: 600, pointerId: 1});
        fireEvent.pointerUp(blocks[1], {clientX: 600, pointerId: 1});
        expect(blocks[1].className).toContain('is-selected');
        expect(screen.getByText('Séquence 2')).toBeTruthy();
    });

    it('applies the volume slider and the mute button to the video', () => {
        renderDialog();
        const video = loadMetadata(60);
        fireEvent.change(screen.getByRole('slider', {name: 'Volume'}), {target: {value: '50'}});
        expect(video.volume).toBe(0.5);
        fireEvent.click(screen.getByRole('button', {name: 'Couper le son'}));
        expect(video.muted).toBe(true);
        fireEvent.click(screen.getByRole('button', {name: 'Rétablir le son'}));
        expect(video.muted).toBe(false);
    });

    describe('keyboard and video info', () => {
        const press = (key, init = {}, target = screen.getByRole('dialog')) => fireEvent.keyDown(target, {key, ...init});

        it('requests the video info for the file and source', async () => {
            const file = new File(['x'], 'a.mp4');
            renderDialog({file});
            await waitFor(() => expect(window.electronAPI.dubbingVideoInfo).toHaveBeenCalledWith({file, src: '/a.mp4'}));
        });

        it('steps one frame with the arrow keys at the probed fps', async () => {
            renderDialog();
            const video = loadMetadata(60, 1);
            await waitFor(() => expect(window.electronAPI.dubbingVideoInfo).toHaveBeenCalled());
            press('ArrowRight');
            expect(video.currentTime).toBeCloseTo(1.04);
            press('ArrowLeft');
            expect(video.currentTime).toBeCloseTo(1);
        });

        it('steps one second with shift', () => {
            renderDialog();
            const video = loadMetadata(60, 5);
            press('ArrowRight', {shiftKey: true});
            expect(video.currentTime).toBe(6);
            press('ArrowLeft', {shiftKey: true});
            expect(video.currentTime).toBe(5);
        });

        it('sets the start with i and the end with o from the current position', () => {
            renderDialog({segments: [seg(0, 50000)]});
            loadMetadata(60, 3);
            press('i');
            expect(document.querySelector('input[name="startOffsetMs.0"]').value).toBe('00:03.000');
            loadMetadata(60, 20);
            press('O');
            expect(document.querySelector('input[name="endOffsetMs.0"]').value).toBe('00:20.000');
        });

        it('toggles playback with space', () => {
            renderDialog();
            const video = loadMetadata(60);
            mockPlayback(video);
            press(' ');
            expect(video.play).toHaveBeenCalled();
        });

        it('ignores the shortcuts while typing in a field', () => {
            renderDialog();
            const video = loadMetadata(60, 5);
            const input = document.querySelector('input[name="fadeInMs.0"]');
            press('ArrowRight', {}, input);
            press('i', {}, input);
            expect(video.currentTime).toBe(5);
            expect(document.querySelector('input[name="startOffsetMs.0"]').value).toBe('00:00.000');
        });

        it('shows the shortcuts hint', () => {
            renderDialog();
            loadMetadata(60);
            expect(document.querySelector('.cut-shortcuts')).toBeTruthy();
        });
    });

    it('selects the first invalid segment on validate', () => {
        renderDialog({segments: [seg(0, 5000), seg(9000, 8000)]});
        fireEvent.click(screen.getByText('Valider'));
        expect(screen.getByText('Séquence 2')).toBeTruthy();
        expect(screen.getByText('La fin doit être supérieure au début.')).toBeTruthy();
    });

    function mockPlayback(video) {
        video.play = jest.fn(() => Promise.resolve());
        video.pause = jest.fn();
    }

    function timeUpdate(video, seconds) {
        video.currentTime = seconds;
        fireEvent.timeUpdate(video);
    }

    it('plays every segment back to back, then stops', () => {
        renderDialog({segments: [seg(2000, 5000), seg(10000, 12000)]});
        const video = loadMetadata(60);
        mockPlayback(video);

        fireEvent.click(screen.getByText('Tout lire'));
        expect(video.currentTime).toBe(2);
        expect(video.play).toHaveBeenCalled();
        expect(screen.getByText('Arrêter')).toBeTruthy();

        timeUpdate(video, 5);
        expect(video.currentTime).toBe(10);
        expect(screen.getByText('Séquence 2')).toBeTruthy();

        timeUpdate(video, 12);
        expect(video.pause).toHaveBeenCalled();
        expect(screen.getByText('Tout lire')).toBeTruthy();
    });

    const overlayOpacity = () => Number(screen.getByTestId('black-fade-overlay').style.opacity);

    it('no longer offers a per-segment Tester button', () => {
        renderDialog();
        expect(screen.queryByText('Tester')).toBeNull();
        expect(screen.queryByRole('button', {name: 'Tester'})).toBeNull();
    });

    it('previews the first 5 seconds of the segment with the fade in', () => {
        renderDialog({segments: [seg(10000, 30000)]});
        const video = loadMetadata(60);
        mockPlayback(video);

        fireEvent.click(screen.getByLabelText('Tester les 5 premières secondes (Début 1)'));
        expect(video.currentTime).toBe(10);
        expect(video.play).toHaveBeenCalled();
        expect(overlayOpacity()).toBe(1);

        timeUpdate(video, 12);
        expect(overlayOpacity()).toBe(0);
        timeUpdate(video, 14.9);
        expect(video.pause).not.toHaveBeenCalled();
        timeUpdate(video, 15);
        expect(video.pause).toHaveBeenCalled();
        expect(screen.getByLabelText('Tester les 5 premières secondes (Début 1)').disabled).toBe(false);
        expect(overlayOpacity()).toBe(0);
    });

    it('previews the last 5 seconds of the segment with the fade out', () => {
        renderDialog({segments: [seg(10000, 30000)]});
        const video = loadMetadata(60);
        mockPlayback(video);

        fireEvent.click(screen.getByLabelText('Tester les 5 dernières secondes (Fin 1)'));
        expect(video.currentTime).toBe(25);
        expect(overlayOpacity()).toBe(0);

        timeUpdate(video, 28);
        expect(overlayOpacity()).toBe(0);
        timeUpdate(video, 29.5);
        expect(overlayOpacity()).toBeCloseTo(0.5);
        expect(video.pause).not.toHaveBeenCalled();
        timeUpdate(video, 30);
        expect(video.pause).toHaveBeenCalled();
    });

    it('starts the end preview at the segment start when it is shorter than 5 seconds', () => {
        renderDialog({segments: [seg(10000, 13000)]});
        const video = loadMetadata(60);
        mockPlayback(video);

        fireEvent.click(screen.getByLabelText('Tester les 5 dernières secondes (Fin 1)'));
        expect(video.currentTime).toBe(10);
    });

    it('stops the start preview at the segment end when it is shorter than 5 seconds', () => {
        renderDialog({segments: [seg(10000, 13000)]});
        const video = loadMetadata(60);
        mockPlayback(video);

        fireEvent.click(screen.getByLabelText('Tester les 5 premières secondes (Début 1)'));
        timeUpdate(video, 13);
        expect(video.pause).toHaveBeenCalled();
    });

    it('stops a preview when its button is clicked again and locks the other edge meanwhile', () => {
        renderDialog({segments: [seg(10000, 30000)]});
        const video = loadMetadata(60);
        mockPlayback(video);
        const startButton = () => screen.getByLabelText('Tester les 5 premières secondes (Début 1)');
        const endButton = () => screen.getByLabelText('Tester les 5 dernières secondes (Fin 1)');

        fireEvent.click(startButton());
        expect(endButton().disabled).toBe(true);
        expect(startButton().disabled).toBe(false);

        fireEvent.click(startButton());
        expect(video.pause).toHaveBeenCalled();
        expect(endButton().disabled).toBe(false);
    });

    it('never shows the native video controls', () => {
        renderDialog({segments: [seg(10000, 30000)]});
        const video = loadMetadata(60);
        mockPlayback(video);
        expect(video.controls).toBe(false);

        fireEvent.click(screen.getByLabelText('Tester les 5 dernières secondes (Fin 1)'));
        expect(video.controls).toBe(false);
        fireEvent.click(screen.getByLabelText('Tester les 5 dernières secondes (Fin 1)'));

        fireEvent.click(screen.getByText('Tout lire'));
        expect(video.controls).toBe(false);
    });

    describe('timeline play button and video click', () => {
        function setPaused(video, paused) {
            Object.defineProperty(video, 'paused', {value: paused, configurable: true});
        }

        it('plays from the cursor when paused, then shows stop and pauses', () => {
            renderDialog();
            const video = loadMetadata(60);
            mockPlayback(video);
            setPaused(video, true);

            fireEvent.click(screen.getByLabelText('Lire depuis le curseur'));
            expect(video.play).toHaveBeenCalledTimes(1);

            setPaused(video, false);
            fireEvent.play(video);
            fireEvent.click(screen.getByLabelText('Arrêter'));
            expect(video.pause).toHaveBeenCalledTimes(1);

            fireEvent.pause(video);
            expect(screen.getByLabelText('Lire depuis le curseur')).toBeTruthy();
        });

        it('toggles playback when clicking the video', () => {
            renderDialog();
            const video = loadMetadata(60);
            mockPlayback(video);
            setPaused(video, true);
            fireEvent.click(video);
            expect(video.play).toHaveBeenCalledTimes(1);

            setPaused(video, false);
            fireEvent.click(video);
            expect(video.pause).toHaveBeenCalledTimes(1);
        });

        it('stops an edge preview when clicking the video', () => {
            renderDialog({segments: [seg(10000, 30000)]});
            const video = loadMetadata(60);
            mockPlayback(video);
            setPaused(video, true);
            const startButton = () => screen.getByLabelText('Tester les 5 premières secondes (Début 1)');

            fireEvent.click(startButton());
            expect(screen.getByLabelText('Arrêter')).toBeTruthy();
            fireEvent.click(video);
            expect(video.pause).toHaveBeenCalled();
            expect(screen.getByLabelText('Lire depuis le curseur')).toBeTruthy();
            expect(screen.getByLabelText('Tester les 5 dernières secondes (Fin 1)').disabled).toBe(false);
        });
    });

    it('skips invalid segments when playing everything', () => {
        renderDialog({segments: [seg(9000, 8000), seg(10000, 12000)]});
        const video = loadMetadata(60);
        mockPlayback(video);

        fireEvent.click(screen.getByText('Tout lire'));
        expect(video.currentTime).toBe(10);
        expect(screen.getByText('Séquence 2')).toBeTruthy();
    });

    it('stops playing everything on demand', () => {
        renderDialog({segments: [seg(0, 5000), seg(10000, 12000)]});
        const video = loadMetadata(60);
        mockPlayback(video);

        fireEvent.click(screen.getByText('Tout lire'));
        fireEvent.click(screen.getByText('Arrêter'));
        expect(video.pause).toHaveBeenCalled();
        timeUpdate(video, 5);
        expect(video.currentTime).toBe(5);
        expect(screen.getByText('Tout lire')).toBeTruthy();
    });

    it('locks the whole dialog and pauses playback while cutting', async () => {
        window.electronAPI.dubbingCut = jest.fn(() => new Promise(() => {}));
        renderDialog({segments: [seg(0, 5000), seg(10000, 12000)]});
        const video = loadMetadata(60);
        mockPlayback(video);
        fireEvent.click(screen.getByText('Tout lire'));

        fireEvent.click(screen.getByText('Valider'));

        await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
        expect(video.pause).toHaveBeenCalled();
        expect(document.querySelector('.cut-dialog-body').hasAttribute('inert')).toBe(true);
        expect(screen.getByRole('dialog').getAttribute('aria-busy')).toBe('true');
        expect(screen.getByLabelText('Afficher la séquence 2').disabled).toBe(true);
        expect(document.querySelector('input[name="startOffsetMs.0"]').disabled).toBe(true);
        expect(document.querySelector('input[name="endOffsetMs.0"]').disabled).toBe(true);
        expect(document.querySelector('input[name="fadeInMs.0"]').disabled).toBe(true);
        expect(screen.getByLabelText('Position actuelle (Début 1)').disabled).toBe(true);
        expect(screen.getByText('Tout lire').closest('button').disabled).toBe(true);
        expect(screen.getByText('Valider').disabled).toBe(true);

        fireEvent.click(screen.getByLabelText('Afficher la séquence 2'));
        expect(screen.getByText('Séquence 1')).toBeTruthy();
    });

    it('closes from the header button', () => {
        const {onClose} = renderDialog();
        fireEvent.click(screen.getByLabelText('Fermer le découpage'));
        expect(onClose).toHaveBeenCalled();
    });

    it('creates a default full-length segment once the duration is known', () => {
        renderDialog({segments: []});
        expect(screen.queryByText('Séquence 1')).toBeNull();
        loadMetadata(42);
        expect(screen.getByText('Séquence 1')).toBeTruthy();
        expect(document.querySelector('input[name="endOffsetMs.0"]').value).toBe('00:42.000');
    });

    it('adds a segment starting at the current position, capped by the media duration', () => {
        renderDialog();
        loadMetadata(15, 12);
        fireEvent.click(screen.getByLabelText('Ajouter une séquence'));
        expect(screen.getByText('Séquence 2')).toBeTruthy();
        expect(document.querySelector('input[name="startOffsetMs.1"]').value).toBe('00:12.000');
        expect(document.querySelector('input[name="endOffsetMs.1"]').value).toBe('00:15.000');
        expect(document.querySelector('input[name="fadeInMs.1"]').value).toBe('1000');
    });

    it('removes a segment', () => {
        renderDialog({segments: [seg(0, 5000), seg(6000, 9000)]});
        fireEvent.click(screen.getByLabelText('Supprimer la séquence 1'));
        expect(screen.queryByText('Séquence 2')).toBeNull();
        expect(screen.getByText('Durée totale : 0:03.000')).toBeTruthy();
    });

    it('sets the start from the current video position', () => {
        renderDialog();
        loadMetadata(60, 3.4567);
        fireEvent.click(screen.getByLabelText('Position actuelle (Début 1)'));
        expect(document.querySelector('input[name="startOffsetMs.0"]').value).toBe('00:03.457');
    });

    it('shows a validation error and does not cut when a segment is invalid', async () => {
        renderDialog({segments: [seg(5000, 5000)]});
        fireEvent.click(screen.getByText('Valider'));
        expect(await screen.findByText('La fin doit être supérieure au début.')).toBeTruthy();
        expect(window.electronAPI.dubbingCut).not.toHaveBeenCalled();
    });

    it('requires at least one segment', () => {
        renderDialog({segments: []});
        fireEvent.click(screen.getByText('Valider'));
        expect(screen.getByText('Ajoutez au moins une séquence.')).toBeTruthy();
    });

    it('rejects fades longer than the segment', () => {
        renderDialog({segments: [seg(0, 1500)]});
        fireEvent.click(screen.getByText('Valider'));
        expect(screen.getByText('Les fondus ne peuvent pas dépasser la durée de la séquence.')).toBeTruthy();
    });

    it('cuts on validate and passes the cut file to onValidate', async () => {
        const {onValidate} = renderDialog({file: undefined, segments: [seg(0, 5000), seg(8000, 12000)]});
        fireEvent.click(screen.getByText('Valider'));

        expect(screen.getByText('Découpage en cours…')).toBeTruthy();
        expect(screen.getByText('Valider').disabled).toBe(true);
        await waitFor(() => expect(onValidate).toHaveBeenCalledWith({segments: [seg(0, 5000), seg(8000, 12000)], cutSrc: '/cut.mp4'}));
        expect(window.electronAPI.dubbingCut).toHaveBeenCalledWith({file: undefined, src: '/a.mp4', stepId: 'step-1', segments: [seg(0, 5000), seg(8000, 12000)]});
    });

    it('shows the cut error and re-enables the buttons', async () => {
        window.electronAPI.dubbingCut.mockRejectedValue(new Error('ffmpeg a échoué'));
        const {onValidate} = renderDialog();
        fireEvent.click(screen.getByText('Valider'));

        expect(await screen.findByText('ffmpeg a échoué')).toBeTruthy();
        expect(onValidate).not.toHaveBeenCalled();
        expect(screen.getByText('Valider').disabled).toBe(false);
    });

    it('does not close on Escape or overlay click while cutting', () => {
        window.electronAPI.dubbingCut.mockReturnValue(new Promise(() => {}));
        const {onClose} = renderDialog();
        fireEvent.click(screen.getByText('Valider'));
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        fireEvent.click(document.querySelector('.confirm-dialog-overlay'));
        expect(onClose).not.toHaveBeenCalled();
    });

    it('closes on Escape and on Annuler when idle', () => {
        const {onClose} = renderDialog();
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        fireEvent.click(screen.getByText('Annuler'));
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it('reopened on a cut step, loads the cut file and cuts again from it', async () => {
        const full = {startOffsetMs: 0, endOffsetMs: 7000, fadeInMs: 0, fadeOutMs: 0};
        const {onValidate} = renderDialog({src: '/cut.mp4', cutSrc: '/cut.mp4', file: undefined, segments: [full]});
        const video = loadMetadata(7);
        expect(video.src).toBe(new URL(toFileUrl('/cut.mp4'), document.baseURI).href);
        expect(screen.getByText('Séquence 1')).toBeTruthy();
        expect(screen.queryByLabelText('Afficher la séquence 2')).toBeNull();

        fireEvent.click(screen.getByText('Valider'));
        await waitFor(() => expect(onValidate).toHaveBeenCalled());
        expect(window.electronAPI.dubbingCut).toHaveBeenCalledWith({file: undefined, src: '/cut.mp4', stepId: 'step-1', segments: [full]});
    });
});
