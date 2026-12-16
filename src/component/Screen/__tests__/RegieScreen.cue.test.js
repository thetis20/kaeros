import '../../../lib/i18n';
import {act, render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import RegieScreen from '../RegieScreen';

const SPEAKERS = {kind: 'audiooutput', deviceId: 'spk', label: 'Haut-parleurs (Built-in)', groupId: 'g1'};
const HEADPHONES = {kind: 'audiooutput', deviceId: 'hp', label: 'Écouteurs externes (Built-in)', groupId: 'g2'};
const defaultTo = (device) => ({...device, deviceId: 'default', label: `Default - ${device.label}`});

const TRACKS = [
    {id: 't1', kind: 'musique', name: 'ABBA — Waterloo', artiste: 'ABBA', titre: 'Waterloo', src: '/tmp/t1.mp3', tags: []},
    {id: 't2', kind: 'musique', name: 'Générique', src: '/tmp/t2.mp3', tags: []},
    {id: 't3', kind: 'bruitage', name: 'Applaudissements', src: '/tmp/t3.mp3', tags: []},
];

describe('RegieScreen private preview', () => {
    const originalAudio = window.Audio;
    let devices;
    let mediaDevices;
    let players;
    let onAudioPlay;

    beforeEach(() => {
        localStorage.clear();
        delete window.session;
        window.electronAPI = {
            workflowFetch: jest.fn(),
            trackFetch: jest.fn(),
            tagFetch: jest.fn(),
            historicalDayFetch: jest.fn(() => Promise.resolve({
                meteo: null,
                jours: [],
                radio: {actuel: {artiste: 'ABBA', titre: 'Waterloo', semaines: 2}, precedents: []},
            })),
            historicalDataStatus: jest.fn(() => Promise.resolve({imported: true, manifest: {musique: {debut: '1970', fin: '2020'}}})),
        };
        mediaDevices = new EventTarget();
        mediaDevices.enumerateDevices = jest.fn(() => Promise.resolve(devices));
        Object.defineProperty(navigator, 'mediaDevices', {configurable: true, value: mediaDevices});
        players = [];
        window.Audio = function FakeAudio() {
            const el = document.createElement('audio');
            el.setSinkId = jest.fn(() => Promise.resolve());
            el.play = jest.fn(() => Promise.resolve());
            el.pause = jest.fn();
            players.push(el);
            return el;
        };
        onAudioPlay = jest.fn();
        document.addEventListener('audio-play', onAudioPlay);
    });

    afterEach(() => {
        document.removeEventListener('audio-play', onAudioPlay);
        window.Audio = originalAudio;
        delete navigator.mediaDevices;
    });

    async function renderRegie(list) {
        devices = list;
        await act(async () => {
            render(<RegieScreen/>);
        });
        act(() => {
            document.dispatchEvent(new CustomEvent('track-onchange', {detail: TRACKS}));
        });
    }

    function openTab(name) {
        fireEvent.click(screen.getByRole('button', {name}));
    }

    function row(name) {
        return within(screen.getByText(name).closest('.step-row'));
    }

    async function startPreview(name) {
        await act(async () => {
            fireEvent.click(row(name).getByRole('button', {name: 'Pré-écouter'}));
        });
        await waitFor(() => expect(players[0]?.getAttribute('src')).toBeTruthy());
        fireEvent(players[0], new Event('loadedmetadata'));
        players[0].pause.mockClear();
    }

    it('offers nothing with a single output', async () => {
        await renderRegie([defaultTo(SPEAKERS), SPEAKERS]);

        expect(screen.queryByRole('button', {name: 'Pré-écouter', hidden: true})).toBeNull();
        expect(screen.queryByLabelText('Pré-écoute')).toBeNull();
    });

    it('offers the preview in the three audio tabs, and no output bar in Session', async () => {
        await renderRegie([defaultTo(SPEAKERS), SPEAKERS, HEADPHONES]);

        expect(screen.getByText('Live : Haut-parleurs')).toBeVisible();
        expect(screen.getByLabelText('Pré-écoute')).toHaveDisplayValue('Écouteurs externes');
        expect(screen.getByLabelText('Pré-écoute').closest('.tab-panel')).toBeVisible();
        expect(screen.getAllByRole('button', {name: 'Pré-écouter'})).toHaveLength(2);
        openTab('Bruitage');
        expect(screen.getAllByRole('button', {name: 'Pré-écouter'})).toHaveLength(1);
        openTab("C'était ici");
        expect(screen.getAllByRole('button', {name: 'Pré-écouter'})).toHaveLength(1);
        openTab('Session');
        expect(screen.queryByLabelText('Pré-écoute')).toBeNull();
    });

    it('plays on the secondary output without starting the track live', async () => {
        await renderRegie([defaultTo(SPEAKERS), SPEAKERS, HEADPHONES]);
        await startPreview('Générique');

        expect(players[0].setSinkId).toHaveBeenCalledWith('hp');
        expect(players[0].play).toHaveBeenCalledTimes(1);
        expect(onAudioPlay).not.toHaveBeenCalled();
    });

    it('stops the preview when the same track goes live, not when another one does', async () => {
        await renderRegie([defaultTo(SPEAKERS), SPEAKERS, HEADPHONES]);
        await startPreview('Générique');

        fireEvent.click(row('Applaudissements').getByRole('button', {name: 'Démarrer', hidden: true}));
        expect(players[0].pause).not.toHaveBeenCalled();

        fireEvent.click(row('Générique').getByRole('button', {name: 'Démarrer'}));
        expect(players[0].pause).toHaveBeenCalled();
        expect(onAudioPlay).toHaveBeenCalledTimes(2);
    });

    it('keeps the preview playing across tabs', async () => {
        await renderRegie([defaultTo(SPEAKERS), SPEAKERS, HEADPHONES]);
        await startPreview('Générique');

        openTab('Session');
        openTab('Musique');

        expect(players[0].pause).not.toHaveBeenCalled();
        expect(row('Générique').getByRole('button', {name: 'Arrêter la pré-écoute'})).toBeVisible();
    });

    it('never moves to the speakers when the auto-selected headphones become the default output', async () => {
        await renderRegie([defaultTo(SPEAKERS), SPEAKERS, HEADPHONES]);
        await startPreview('Générique');

        devices = [defaultTo(HEADPHONES), SPEAKERS, HEADPHONES];
        await act(async () => {
            mediaDevices.dispatchEvent(new Event('devicechange'));
        });

        expect(players[0].pause).toHaveBeenCalled();
        expect(screen.queryByRole('button', {name: 'Pré-écouter'})).toBeNull();
        expect(screen.getByLabelText('Pré-écoute')).toHaveDisplayValue('Choisir une sortie…');
        expect(screen.getByText('Live : Écouteurs externes')).toBeVisible();
    });
});
