import '../../../lib/i18n';
import {act, render, screen, fireEvent} from '@testing-library/react';
import RegieScreen from '../RegieScreen';

describe('RegieScreen', () => {
    beforeEach(() => {
        window.electronAPI = {
            workflowFetch: jest.fn(),
            sessionPlay: jest.fn(),
            trackFetch: jest.fn(),
            trackChange: jest.fn(),
            sessionNext: jest.fn(),
            sessionPrevious: jest.fn(),
            sessionToStep: jest.fn(),
            tagFetch: jest.fn(),
        };
        delete window.session;
    });

    function seedWorkflows(workflows) {
        act(() => {
            document.dispatchEvent(new CustomEvent('workflow-onchange', {detail: workflows}));
        });
    }

    function seedTracks(tracks) {
        act(() => {
            document.dispatchEvent(new CustomEvent('track-onchange', {detail: tracks}));
        });
    }

    function openTab(name) {
        fireEvent.click(screen.getByRole('button', {name}));
    }

    it('shows the empty state with one card per workflow when no session is running', () => {
        render(<RegieScreen onPlay={() => {}} checking={false}/>);
        seedWorkflows([
            {id: 'wf-1', name: 'Remise des diplômes'},
            {id: 'wf-2', name: 'Gala annuel'},
        ]);
        openTab('Session');

        expect(screen.getByText('Remise des diplômes')).toBeTruthy();
        expect(screen.getByText('Gala annuel')).toBeTruthy();
        expect(screen.getByText('Aucune session en cours. Choisis une session à démarrer.')).toBeTruthy();
        expect(screen.getAllByRole('button', {name: 'Démarrer'})).toHaveLength(2);
    });

    it('calls onPlay with the workflow whose card was clicked', () => {
        const onPlay = jest.fn();
        render(<RegieScreen onPlay={onPlay} checking={false}/>);
        const workflow = {id: 'wf-1', name: 'Remise des diplômes'};
        seedWorkflows([workflow]);
        openTab('Session');

        fireEvent.click(screen.getByRole('button', {name: 'Démarrer'}));

        expect(onPlay).toHaveBeenCalledWith(workflow);
        expect(window.electronAPI.sessionPlay).not.toHaveBeenCalled();
    });

    it('disables the play button and shows the checking label while media is being checked', () => {
        render(<RegieScreen onPlay={() => {}} checking={true}/>);
        seedWorkflows([{id: 'wf-1', name: 'Remise des diplômes'}]);
        openTab('Session');

        expect(screen.getByRole('button', {name: 'Vérification des médias…'})).toBeDisabled();
    });

    it('renders the live session controller instead of the empty state once a session is running', () => {
        window.session = {
            track: {type: 'time', paused: true, status: 'STATUS_RUNNING', count: 1, impro: 5},
            steps: [{id: 's1', name: 'Step 1'}],
            index: 0,
        };
        render(<RegieScreen onPlay={() => {}} checking={false}/>);

        expect(screen.queryByText('Aucune session en cours. Choisis une session à démarrer.')).toBeNull();
        expect(screen.getByText('Step 1')).toBeTruthy();
    });

    it('opens on Musique when no session is running and shows one panel at a time', () => {
        render(<RegieScreen/>);
        seedWorkflows([{id: 'wf-1', name: 'Remise des diplômes'}]);
        seedTracks([{id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: []}]);

        expect(screen.getByRole('button', {name: 'Musique'})).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('Générique')).toBeVisible();
        expect(screen.getByText('Remise des diplômes')).not.toBeVisible();
        expect(screen.getByLabelText('Date')).not.toBeVisible();

        openTab('Session');
        expect(screen.getByText('Générique')).not.toBeVisible();
        expect(screen.getByText('Remise des diplômes')).toBeVisible();
        expect(screen.getByLabelText('Date')).not.toBeVisible();

        openTab("C'était ici");
        expect(screen.getByText('Générique')).not.toBeVisible();
        expect(screen.getByText('Remise des diplômes')).not.toBeVisible();
        expect(screen.getByLabelText('Date')).toBeVisible();
    });

    it('opens on Session when a session is running and keeps its keyboard shortcuts on other tabs', () => {
        window.session = {
            track: {type: 'time', paused: true, status: 'STATUS_RUNNING', count: 1, impro: 5},
            steps: [{id: 's1', name: 'Step 1', type: 'time'}, {id: 's2', name: 'Step 2', type: 'time'}],
            index: 0,
        };
        render(<RegieScreen/>);
        expect(screen.getByText('Step 1')).toBeVisible();

        openTab('Musique');
        expect(screen.getByText('Step 1')).not.toBeVisible();
        fireEvent.keyDown(document, {key: 'ArrowRight'});

        expect(window.electronAPI.sessionNext).toHaveBeenCalledTimes(1);
    });

    it('keeps the music filter when switching tabs', () => {
        render(<RegieScreen/>);
        act(() => {
            document.dispatchEvent(new CustomEvent('tag-onchange', {detail: [{id: 'tag1', name: 'Disco', color: '#AE3EC9'}]}));
        });
        seedTracks([{id: 't1', kind: 'musique', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1']}]);
        fireEvent.click(screen.getByRole('button', {name: 'Disco'}));

        openTab('Session');
        openTab('Musique');

        expect(screen.getByRole('button', {name: 'Disco'})).toHaveClass('is-active');
    });

    it('splits musiques and bruitages between their own tabs', () => {
        render(<RegieScreen/>);
        seedTracks([
            {id: 't1', kind: 'musique', name: 'Générique', src: '/tmp/t1.mp3', tags: []},
            {id: 't2', kind: 'bruitage', name: 'Applaudissements', src: '/tmp/t2.mp3', tags: []},
        ]);
        expect(screen.getByText('Générique')).toBeVisible();
        expect(screen.getByText('Applaudissements')).not.toBeVisible();

        openTab('Bruitage');

        expect(screen.getByText('Générique')).not.toBeVisible();
        expect(screen.getByText('Applaudissements')).toBeVisible();
    });

    it('renders RegieLiveController alongside the step list once a session is running', () => {
        window.session = {
            track: {type: 'time', paused: true, status: 'STATUS_RUNNING', count: 1, impro: 5},
            steps: [{id: 's1', name: 'Step 1', type: 'time'}],
            index: 0,
        };
        render(<RegieScreen/>);

        expect(screen.getByText('Step 1')).toBeTruthy();
        expect(screen.getByText('Impro 1 / 5')).toBeTruthy();
    });

    it('fills the Musique tab with tracks from useTracks', () => {
        render(<RegieScreen/>);
        seedWorkflows([]);
        seedTracks([{id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1']}]);

        expect(screen.getByText('Générique')).toBeTruthy();
    });

    it('dispatches audio-play and shows the track as playing when "Démarrer" is clicked', () => {
        render(<RegieScreen/>);
        seedWorkflows([]);
        seedTracks([{id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1']}]);

        fireEvent.click(screen.getByRole('button', {name: 'Démarrer'}));

        expect(screen.getByRole('button', {name: 'En cours'})).toBeDisabled();
    });
});
