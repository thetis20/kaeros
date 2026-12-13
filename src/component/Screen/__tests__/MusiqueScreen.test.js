import '../../../lib/i18n';
import {act, render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import MusiqueScreen from '../MusiqueScreen';

const TAGS = [
    {id: 'tag1', name: 'Musique', color: '#4C6EFF'},
    {id: 'tag2', name: 'Bruitage', color: '#F76707'},
    {id: 'tag3', name: 'Disco', color: '#AE3EC9'},
];

describe('MusiqueScreen', () => {
    beforeEach(() => {
        window.electronAPI = {
            trackFetch: jest.fn(),
            trackSave: jest.fn(),
            trackRemove: jest.fn(),
            tagFetch: jest.fn(),
            tagCreate: jest.fn(),
        };
    });

    function seedTracks(tracks) {
        act(() => {
            document.dispatchEvent(new CustomEvent('track-onchange', {detail: tracks}));
        });
    }

    function seedTags(tags) {
        act(() => {
            document.dispatchEvent(new CustomEvent('tag-onchange', {detail: tags}));
        });
    }

    function selectTag(name) {
        const input = screen.getByPlaceholderText('Rechercher ou créer un tag');
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: name}});
        const dropdown = document.querySelector('.tag-multiselect-dropdown');
        fireEvent.mouseDown(within(dropdown).getByRole('button', {name}));
    }

    function setOffsetPart(part, value) {
        fireEvent.change(document.querySelector(`input[name="startOffsetMs.${part}"]`), {target: {value}});
    }

    it('shows validation errors and does not save when the add form is submitted empty', () => {
        render(<MusiqueScreen/>);
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(screen.getByText('Le nom est obligatoire.')).toBeTruthy();
        expect(screen.getByText('Veuillez sélectionner au moins un tag.')).toBeTruthy();
        expect(screen.getByText('Un fichier audio est obligatoire.')).toBeTruthy();
        expect(window.electronAPI.trackSave).not.toHaveBeenCalled();
    });

    it('shows a validation error and does not save when the start offset is negative', () => {
        render(<MusiqueScreen/>);
        seedTags(TAGS);
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
        selectTag('Disco');
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
        setOffsetPart('ms', '-1');
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(screen.getByText('Le point de départ doit être une durée positive (millisecondes entières).')).toBeTruthy();
        expect(window.electronAPI.trackSave).not.toHaveBeenCalled();
    });

    it('saves a new track with the entered start offset in milliseconds', () => {
        render(<MusiqueScreen/>);
        seedTags(TAGS);
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
        selectTag('Disco');
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
        setOffsetPart('ms', '250');
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({
            startOffsetMs: 250,
        }));
    });

    it('saves the start offset as milliseconds when entered in minutes and seconds', () => {
        render(<MusiqueScreen/>);
        seedTags(TAGS);
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
        selectTag('Disco');
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
        setOffsetPart('min', '1');
        setOffsetPart('sec', '5');
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({
            startOffsetMs: 65000,
        }));
    });

    it('displays an existing start offset split into minutes, seconds and milliseconds', () => {
        render(<MusiqueScreen/>);
        seedTracks([
            {id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1'], startOffsetMs: 250},
        ]);
        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));

        expect(document.querySelector('input[name="startOffsetMs.min"]').value).toBe('0');
        expect(document.querySelector('input[name="startOffsetMs.sec"]').value).toBe('0');
        expect(document.querySelector('input[name="startOffsetMs.ms"]').value).toBe('250');
    });

    it('does not show the test-playback button when no audio source is selected yet', () => {
        render(<MusiqueScreen/>);
        expect(screen.queryByRole('button', {name: 'Tester'})).toBeNull();
    });

    it('seeks the preview player to the entered offset and plays it when Tester is clicked', () => {
        render(<MusiqueScreen/>);
        global.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
        global.URL.revokeObjectURL = jest.fn();
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
        setOffsetPart('ms', '250');

        fireEvent.click(screen.getByRole('button', {name: 'Tester'}));
        const previewEl = document.querySelector('audio');
        const playSpy = jest.spyOn(previewEl, 'play').mockImplementation(() => Promise.resolve());
        fireEvent(previewEl, new Event('loadedmetadata'));

        expect(global.URL.createObjectURL).toHaveBeenCalledWith(file);
        expect(previewEl.currentTime).toBe(0.25);
        expect(playSpy).toHaveBeenCalled();
    });

    it('does not leave the play() promise unhandled when playback is interrupted by a pause', () => {
        render(<MusiqueScreen/>);
        global.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
        global.URL.revokeObjectURL = jest.fn();
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
        fireEvent.click(screen.getByRole('button', {name: 'Tester'}));

        const previewEl = document.querySelector('audio');
        const rejectedPlayResult = {catch: jest.fn(() => rejectedPlayResult)};
        jest.spyOn(previewEl, 'play').mockReturnValue(rejectedPlayResult);

        fireEvent(previewEl, new Event('loadedmetadata'));

        expect(rejectedPlayResult.catch).toHaveBeenCalled();
    });

    it('does not stack a second play() when Tester is clicked again before metadata has loaded', () => {
        render(<MusiqueScreen/>);
        global.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
        global.URL.revokeObjectURL = jest.fn();
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});

        fireEvent.click(screen.getByRole('button', {name: 'Tester'}));
        fireEvent.click(screen.getByRole('button', {name: 'Tester'}));

        const previewEl = document.querySelector('audio');
        const playSpy = jest.spyOn(previewEl, 'play').mockImplementation(() => Promise.resolve());
        fireEvent(previewEl, new Event('loadedmetadata'));

        expect(playSpy).toHaveBeenCalledTimes(1);
    });

    it('saves a new track with the entered name, selected tags and picked file', () => {
        render(<MusiqueScreen/>);
        seedTags(TAGS);
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
        selectTag('Disco');
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({
            name: 'Générique',
            tags: ['tag3'],
            file,
        }));
        expect(window.electronAPI.trackSave.mock.calls[0][0]).not.toHaveProperty('id');
    });

    it('allows selecting several tags on the same track', () => {
        render(<MusiqueScreen/>);
        seedTags(TAGS);
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
        selectTag('Disco');
        selectTag('Bruitage');
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({
            tags: ['tag3', 'tag2'],
        }));
    });

    it('fills the empty name field with the picked file name (without extension)', () => {
        render(<MusiqueScreen/>);
        const file = new File(['sound'], 'Générique 1.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});

        expect(screen.getByLabelText('Nom').value).toBe('Générique 1');
    });

    it('does not overwrite an already-entered name when a file is picked', () => {
        render(<MusiqueScreen/>);
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Mon titre'}});
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});

        expect(screen.getByLabelText('Nom').value).toBe('Mon titre');
    });

    it('filters the track list by tag when a tab is clicked', () => {
        render(<MusiqueScreen/>);
        seedTags(TAGS);
        seedTracks([
            {id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1']},
            {id: 't2', name: 'Applaudissements', src: '/tmp/t2.mp3', tags: ['tag2']},
        ]);

        expect(screen.getByText('Générique')).toBeTruthy();
        expect(screen.getByText('Applaudissements')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'Bruitage'}));

        expect(screen.queryByText('Générique')).toBeNull();
        expect(screen.getByText('Applaudissements')).toBeTruthy();
    });

    it('populates the form for editing and calls trackSave with the existing id on submit', () => {
        render(<MusiqueScreen/>);
        seedTags(TAGS);
        seedTracks([
            {id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1'], createdAt: '2024-01-01', updatedAt: '2024-01-01'},
        ]);

        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
        expect(screen.getByLabelText('Nom').value).toBe('Générique');

        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique Remix'}});
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({
            id: 't1',
            name: 'Générique Remix',
            src: '/tmp/t1.mp3',
            tags: ['tag1'],
        }));
    });

    it('removes a track when its delete button is clicked', () => {
        render(<MusiqueScreen/>);
        seedTracks([
            {id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1']},
        ]);

        fireEvent.click(screen.getByRole('button', {name: 'Supprimer'}));

        expect(window.electronAPI.trackRemove).toHaveBeenCalledWith('t1');
    });

    describe('navigation guard', () => {
        it('is dirty after typing, and clean again after edit(track)', () => {
            const guardRef = {current: null};
            render(<MusiqueScreen guardRef={guardRef}/>);
            expect(guardRef.current.isDirty()).toBe(false);

            fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
            expect(guardRef.current.isDirty()).toBe(true);

            seedTracks([{id: 't1', name: 'Autre', src: '/tmp/t1.mp3', tags: ['tag1']}]);
            fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
            expect(guardRef.current.isDirty()).toBe(false);
        });

        it('is clean after a successful submit and save() returns false when invalid', () => {
            const guardRef = {current: null};
            render(<MusiqueScreen guardRef={guardRef}/>);
            seedTags(TAGS);

            fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
            let result;
            act(() => { result = guardRef.current.save(); });
            expect(result).toBe(false);
            expect(guardRef.current.isDirty()).toBe(true);

            selectTag('Disco');
            const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
            fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
            fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

            expect(window.electronAPI.trackSave).toHaveBeenCalledTimes(1);
            expect(guardRef.current.isDirty()).toBe(false);
        });
    });

    describe('kinds and music fields', () => {
        const pickFile = () => {
            const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
            fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
            return file;
        };

        function fillBasics(name = 'Titre libre') {
            fireEvent.change(screen.getByLabelText('Nom'), {target: {value: name}});
            selectTag('Disco');
            return pickFile();
        }

        it('shows the music fields by default and hides them for a bruitage', () => {
            render(<MusiqueScreen/>);
            expect(screen.getByLabelText('Artiste')).toBeTruthy();
            expect(screen.getByLabelText('1re semaine n°1')).toBeTruthy();

            fireEvent.click(screen.getByRole('radio', {name: 'Bruitage'}));

            expect(screen.queryByLabelText('Artiste')).toBeNull();
            expect(screen.queryByLabelText('Semaines n°1')).toBeNull();
        });

        it('filters the list by kind with the kind tabs', () => {
            render(<MusiqueScreen/>);
            seedTracks([
                {id: 't1', kind: 'musique', name: 'Chanson', src: '/a.mp3', tags: ['tag1']},
                {id: 't2', kind: 'bruitage', name: 'Applaudissements', src: '/b.mp3', tags: ['tag1']},
            ]);
            expect(screen.getByText('Chanson')).toBeTruthy();
            expect(screen.queryByText('Applaudissements')).toBeNull();

            fireEvent.click(screen.getByRole('button', {name: 'Bruitages'}));

            expect(screen.queryByText('Chanson')).toBeNull();
            expect(screen.getByText('Applaudissements')).toBeTruthy();
        });

        it('defaults a new form to the active tab kind and keeps it after saving', () => {
            render(<MusiqueScreen/>);
            seedTags(TAGS);
            fireEvent.click(screen.getByRole('button', {name: 'Bruitages'}));
            fireEvent.click(screen.getByRole('radio', {name: 'Bruitage'}));
            fillBasics('Applaudissements');
            fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

            expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({kind: 'bruitage'}));
            expect(screen.getByRole('radio', {name: 'Bruitage'}).checked).toBe(true);
        });

        it('renders the track label with artiste, titre, year and weeks', () => {
            render(<MusiqueScreen/>);
            seedTracks([{id: 't1', kind: 'musique', name: 'x', artiste: 'Goldman', titre: 'Je te donne', annee: 1985, semainesN1: 3, src: '/a.mp3', tags: ['tag1']}]);

            expect(screen.getByText('Goldman — Je te donne · 1985 · 3 sem. n°1')).toBeTruthy();
        });

        it('saves kind and music fields for a musique', () => {
            render(<MusiqueScreen/>);
            seedTags(TAGS);
            fillBasics();
            fireEvent.change(screen.getByLabelText('Artiste'), {target: {value: 'Goldman'}});
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Je te donne'}});
            fireEvent.change(screen.getByLabelText('Année'), {target: {value: '1985'}});
            fireEvent.change(screen.getByLabelText('1re semaine n°1'), {target: {value: '1985-04-20'}});
            fireEvent.change(screen.getByLabelText('Semaines n°1'), {target: {value: '3'}});
            fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

            expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({
                kind: 'musique', artiste: 'Goldman', titre: 'Je te donne', annee: 1985, datePremiereN1: '1985-04-20', semainesN1: 3,
            }));
        });

        it('drops the music fields when saving a bruitage', () => {
            render(<MusiqueScreen/>);
            seedTags(TAGS);
            fireEvent.change(screen.getByLabelText('Artiste'), {target: {value: 'Goldman'}});
            fireEvent.click(screen.getByRole('radio', {name: 'Bruitage'}));
            fillBasics();
            fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

            const payload = window.electronAPI.trackSave.mock.calls[0][0];
            expect(payload.kind).toBe('bruitage');
            ['artiste', 'titre', 'annee', 'datePremiereN1', 'semainesN1'].forEach((field) => expect(payload).not.toHaveProperty(field));
        });

        it('shows validation errors for invalid music fields', () => {
            render(<MusiqueScreen/>);
            seedTags(TAGS);
            fillBasics();
            fireEvent.change(screen.getByLabelText('Année'), {target: {value: '1800'}});
            fireEvent.change(screen.getByLabelText('Semaines n°1'), {target: {value: '0'}});
            fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

            expect(screen.getByText('L’année doit être un entier entre 1900 et 2100.')).toBeTruthy();
            expect(screen.getByText('Le nombre de semaines doit être un entier supérieur ou égal à 1.')).toBeTruthy();
            expect(window.electronAPI.trackSave).not.toHaveBeenCalled();
        });

        it('prefills an empty name with "Artiste — Titre" on blur', () => {
            render(<MusiqueScreen/>);
            fireEvent.change(screen.getByLabelText('Artiste'), {target: {value: 'Goldman'}});
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Je te donne'}});
            fireEvent.blur(screen.getByLabelText('Titre'));

            expect(screen.getByLabelText('Nom').value).toBe('Goldman — Je te donne');
        });

        it('does not overwrite an existing name on blur', () => {
            render(<MusiqueScreen/>);
            fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Mon nom'}});
            fireEvent.change(screen.getByLabelText('Artiste'), {target: {value: 'Goldman'}});
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Je te donne'}});
            fireEvent.blur(screen.getByLabelText('Titre'));

            expect(screen.getByLabelText('Nom').value).toBe('Mon nom');
        });

        it('no longer offers a CSV import button', () => {
            render(<MusiqueScreen/>);
            expect(screen.queryByRole('button', {name: 'Importer un CSV'})).toBeNull();
        });
    });
});
