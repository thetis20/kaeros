import '../../../lib/i18n';
import {act, render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import TrackScreen from '../TrackScreen';

const TAGS = [
    {id: 'tag1', name: 'Rock', color: '#4C6EFF'},
    {id: 'tag2', name: 'Jazz', color: '#F76707'},
    {id: 'tag3', name: 'Disco', color: '#AE3EC9'},
];

describe('TrackScreen', () => {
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

    function openAdd(label = 'Ajouter un morceau') {
        fireEvent.click(screen.getByRole('button', {name: label}));
    }

    function setOffset(value) {
        fireEvent.change(document.querySelector('input[name="startOffsetMs"]'), {target: {value}});
    }

    it('does not show the form by default and opens it from the add button', () => {
        render(<TrackScreen kind="musique"/>);
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.queryByLabelText('Nom')).toBeNull();

        openAdd();

        expect(within(screen.getByRole('dialog')).getByText('Ajouter un morceau')).toBeTruthy();
        expect(screen.getByLabelText('Nom').value).toBe('');
    });

    it('opens the dialog prefilled with the track when Modifier is clicked', () => {
        render(<TrackScreen kind="musique"/>);
        seedTracks([{id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1']}]);
        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));

        expect(within(screen.getByRole('dialog')).getByText('Modifier le morceau')).toBeTruthy();
        expect(screen.getByLabelText('Nom').value).toBe('Générique');
    });

    it('closes the dialog after a successful save', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [new File(['s'], 'track.mp3', {type: 'audio/mpeg'})]}});
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.trackSave).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('keeps the dialog open when validation fails', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(screen.getByRole('dialog')).toBeTruthy();
        expect(screen.getByText('Le nom est obligatoire.')).toBeTruthy();
    });

    it('closes a clean dialog on Annuler without asking', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
        fireEvent.click(screen.getByRole('button', {name: 'Annuler'}));

        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('asks before closing a dirty dialog, and discarding resets the form', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Brouillon'}});
        fireEvent.click(screen.getByRole('button', {name: 'Annuler'}));

        expect(screen.getByText('Modifications non enregistrées')).toBeTruthy();
        expect(screen.getByLabelText('Nom').value).toBe('Brouillon');

        fireEvent.click(screen.getByRole('button', {name: 'Continuer sans enregistrer'}));
        expect(screen.queryByLabelText('Nom')).toBeNull();

        openAdd();
        expect(screen.getByLabelText('Nom').value).toBe('');
    });

    it('shows validation errors and does not save when the add form is submitted empty', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(screen.getByText('Le nom est obligatoire.')).toBeTruthy();
        expect(screen.queryByText('Veuillez sélectionner au moins un tag.')).toBeNull();
        expect(screen.getByText('Un fichier audio est obligatoire.')).toBeTruthy();
        expect(window.electronAPI.trackSave).not.toHaveBeenCalled();
    });

    it('marks a start offset that is not a mm:ss.mmm time as invalid', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
        setOffset('-1');

        expect(document.querySelector('input[name="startOffsetMs"]').className).toContain('is-invalid');
    });

    it('saves a new track with the entered start offset in milliseconds', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
        seedTags(TAGS);
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
        selectTag('Disco');
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
        setOffset('00:00.250');
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({
            startOffsetMs: 250,
        }));
    });

    it('saves the start offset as milliseconds when entered as mm:ss.mmm', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
        seedTags(TAGS);
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
        selectTag('Disco');
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
        setOffset('01:05.000');
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({
            startOffsetMs: 65000,
        }));
    });

    it('displays an existing start offset as mm:ss.mmm', () => {
        render(<TrackScreen kind="musique"/>);
        seedTracks([
            {id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1'], startOffsetMs: 250},
        ]);
        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));

        expect(document.querySelector('input[name="startOffsetMs"]').value).toBe('00:00.250');
    });

    it('does not show the test-playback button when no audio source is selected yet', () => {
        render(<TrackScreen kind="musique"/>);
        expect(screen.queryByRole('button', {name: 'Tester'})).toBeNull();
    });

    it('seeks the preview player to the entered offset and plays it when Tester is clicked', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
        global.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
        global.URL.revokeObjectURL = jest.fn();
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
        setOffset('00:00.250');

        fireEvent.click(screen.getByRole('button', {name: 'Tester'}));
        const previewEl = document.querySelector('audio');
        const playSpy = jest.spyOn(previewEl, 'play').mockImplementation(() => Promise.resolve());
        fireEvent(previewEl, new Event('loadedmetadata'));

        expect(global.URL.createObjectURL).toHaveBeenCalledWith(file);
        expect(previewEl.currentTime).toBe(0.25);
        expect(playSpy).toHaveBeenCalled();
    });

    it('does not leave the play() promise unhandled when playback is interrupted by a pause', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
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
        render(<TrackScreen kind="musique"/>);
        openAdd();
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
        render(<TrackScreen kind="musique"/>);
        openAdd();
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
        render(<TrackScreen kind="musique"/>);
        openAdd();
        seedTags(TAGS);
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
        selectTag('Disco');
        selectTag('Jazz');
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({
            tags: ['tag3', 'tag2'],
        }));
    });

    it('fills the empty name field with the picked file name (without extension)', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
        const file = new File(['sound'], 'Générique 1.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});

        expect(screen.getByLabelText('Nom').value).toBe('Générique 1');
    });

    it('does not overwrite an already-entered name when a file is picked', () => {
        render(<TrackScreen kind="musique"/>);
        openAdd();
        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Mon titre'}});
        const file = new File(['sound'], 'track.mp3', {type: 'audio/mpeg'});
        fireEvent.change(screen.getByLabelText('Fichier audio'), {target: {files: [file]}});

        expect(screen.getByLabelText('Nom').value).toBe('Mon titre');
    });

    it('filters the track list by tag when a tab is clicked', () => {
        render(<TrackScreen kind="musique"/>);
        seedTags(TAGS);
        seedTracks([
            {id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1']},
            {id: 't2', name: 'Applaudissements', src: '/tmp/t2.mp3', tags: ['tag2']},
        ]);

        expect(screen.getByText('Générique')).toBeTruthy();
        expect(screen.getByText('Applaudissements')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'Jazz'}));

        expect(screen.queryByText('Générique')).toBeNull();
        expect(screen.getByText('Applaudissements')).toBeTruthy();
    });

    it('offers only the tags used by the tracks of the page, in the tags order', () => {
        render(<TrackScreen kind="musique"/>);
        seedTags(TAGS);
        seedTracks([
            {id: 't1', kind: 'musique', name: 'Chanson', src: '/a.mp3', tags: ['tag3']},
            {id: 't2', kind: 'bruitage', name: 'Applaudissements', src: '/b.mp3', tags: ['tag2']},
        ]);
        const filter = within(screen.getByRole('group', {name: 'tag-filter'}));

        expect(filter.getAllByRole('button').map((b) => b.textContent)).toEqual(['Tous', 'Disco']);
    });

    it('hides the tag filter bar when no track carries a tag', () => {
        render(<TrackScreen kind="musique"/>);
        seedTags(TAGS);
        seedTracks([{id: 't1', kind: 'musique', name: 'Chanson', src: '/a.mp3', tags: []}]);

        expect(screen.queryByRole('group', {name: 'tag-filter'})).toBeNull();
        expect(screen.getByText('Chanson')).toBeTruthy();
    });

    it('falls back to all tracks when the active tag is no longer used', () => {
        render(<TrackScreen kind="musique"/>);
        seedTags(TAGS);
        seedTracks([
            {id: 't1', kind: 'musique', name: 'Chanson', src: '/a.mp3', tags: ['tag1']},
            {id: 't2', kind: 'musique', name: 'Autre', src: '/b.mp3', tags: ['tag2']},
        ]);
        fireEvent.click(screen.getByRole('button', {name: 'Jazz'}));
        expect(screen.queryByText('Chanson')).toBeNull();

        seedTracks([{id: 't1', kind: 'musique', name: 'Chanson', src: '/a.mp3', tags: ['tag1']}]);

        expect(screen.getByText('Chanson')).toBeTruthy();
        expect(screen.getByRole('button', {name: 'Tous'})).toHaveClass('is-active');
    });

    it('populates the form for editing and calls trackSave with the existing id on submit', () => {
        render(<TrackScreen kind="musique"/>);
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
        render(<TrackScreen kind="musique"/>);
        seedTracks([
            {id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1']},
        ]);

        fireEvent.click(screen.getByRole('button', {name: 'Supprimer'}));

        expect(window.electronAPI.trackRemove).toHaveBeenCalledWith('t1');
    });

    describe('navigation guard', () => {
        it('is dirty after typing, and clean again after edit(track)', () => {
            const guardRef = {current: null};
            render(<TrackScreen kind="musique" guardRef={guardRef}/>);
            expect(guardRef.current.isDirty()).toBe(false);

            openAdd();
            fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Générique'}});
            expect(guardRef.current.isDirty()).toBe(true);

            seedTracks([{id: 't1', name: 'Autre', src: '/tmp/t1.mp3', tags: ['tag1']}]);
            fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
            expect(guardRef.current.isDirty()).toBe(false);
        });

        it('is clean after a successful submit and save() returns false when invalid', () => {
            const guardRef = {current: null};
            render(<TrackScreen kind="musique" guardRef={guardRef}/>);
            seedTags(TAGS);
            openAdd();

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

        it('shows the music fields on the musique page and not on the bruitages page', () => {
            const {unmount} = render(<TrackScreen kind="musique"/>);
            openAdd();
            expect(screen.getByLabelText('Artiste')).toBeTruthy();
            expect(screen.getByLabelText('Année')).toBeTruthy();
            expect(screen.queryByRole('radio')).toBeNull();
            unmount();

            render(<TrackScreen kind="bruitage"/>);
            openAdd('Ajouter un bruitage');

            expect(screen.queryByLabelText('Artiste')).toBeNull();
            expect(screen.queryByLabelText('Semaines n°1')).toBeNull();
            expect(screen.queryByRole('radio')).toBeNull();
        });

        it('lists only the tracks of its own kind, tracks without kind counting as musique', () => {
            const tracks = [
                {id: 't1', kind: 'musique', name: 'Chanson', src: '/a.mp3', tags: ['tag1']},
                {id: 't2', kind: 'bruitage', name: 'Applaudissements', src: '/b.mp3', tags: ['tag1']},
                {id: 't3', name: 'Ancienne', src: '/c.mp3', tags: ['tag1']},
            ];
            const {unmount} = render(<TrackScreen kind="musique"/>);
            seedTracks(tracks);
            expect(screen.getByText('Chanson')).toBeTruthy();
            expect(screen.getByText('Ancienne')).toBeTruthy();
            expect(screen.queryByText('Applaudissements')).toBeNull();
            unmount();

            render(<TrackScreen kind="bruitage"/>);
            seedTracks(tracks);

            expect(screen.queryByText('Chanson')).toBeNull();
            expect(screen.queryByText('Ancienne')).toBeNull();
            expect(screen.getByText('Applaudissements')).toBeTruthy();
        });

        it('uses the titles and empty message of its kind', () => {
            const {unmount} = render(<TrackScreen kind="musique"/>);
            expect(screen.getByRole('button', {name: 'Ajouter un morceau'})).toBeTruthy();
            expect(screen.getByText('Aucun morceau dans cette catégorie.')).toBeTruthy();
            unmount();

            render(<TrackScreen kind="bruitage"/>);

            expect(screen.getByRole('button', {name: 'Ajouter un bruitage'})).toBeTruthy();
            expect(screen.getByText('Aucun bruitage dans cette catégorie.')).toBeTruthy();
        });

        it('saves with the kind of the page, without the music fields, and keeps it after saving', () => {
            render(<TrackScreen kind="bruitage"/>);
            seedTags(TAGS);
            openAdd('Ajouter un bruitage');
            fillBasics('Applaudissements');
            fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));
            openAdd('Ajouter un bruitage');
            fillBasics('Rires');
            fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

            expect(window.electronAPI.trackSave).toHaveBeenCalledTimes(2);
            window.electronAPI.trackSave.mock.calls.forEach(([payload]) => {
                expect(payload.kind).toBe('bruitage');
                ['artiste', 'titre', 'annee', 'datePremiereN1', 'semainesN1'].forEach((field) => expect(payload).not.toHaveProperty(field));
            });
        });

        it('saves a track without any tag', () => {
            render(<TrackScreen kind="bruitage"/>);
        openAdd('Ajouter un bruitage');
            fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Sans tag'}});
            pickFile();
            fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

            expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({kind: 'bruitage', tags: []}));
        });

        it('renders the track label with artiste, titre, year and weeks computed from the number one runs', async () => {
            window.electronAPI.numberOneRunsFetch = jest.fn().mockResolvedValue([
                {date: '1985-04-20', artiste: 'Goldman', titre: 'Je te donne', semaines: 2, trackId: null},
                {date: '1985-07-06', artiste: 'Goldman', titre: 'Je te donne', semaines: 1, trackId: 't1'},
            ]);
            render(<TrackScreen kind="musique"/>);
            seedTracks([{id: 't1', kind: 'musique', name: 'x', artiste: 'Goldman', titre: 'Je te donne', annee: 1985, src: '/a.mp3', tags: ['tag1']}]);

            expect(await screen.findByText('Goldman — Je te donne · 1985 · 3 sem. n°1')).toBeTruthy();
        });

        it('does not show the number one fields and edits from the raw track without sending derived fields', async () => {
            window.electronAPI.numberOneRunsFetch = jest.fn().mockResolvedValue([
                {date: '1985-04-20', artiste: 'Goldman', titre: 'Je te donne', semaines: 3, trackId: 't1'},
            ]);
            render(<TrackScreen kind="musique"/>);
            seedTracks([{id: 't1', kind: 'musique', name: 'x', artiste: 'Goldman', titre: 'Je te donne', annee: 1985, src: '/a.mp3', tags: []}]);
            await screen.findByText(/3 sem\. n°1/);

            expect(screen.queryByLabelText('1re semaine n°1')).toBeNull();
            expect(screen.queryByLabelText('Semaines n°1')).toBeNull();

            fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
            fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

            const payload = window.electronAPI.trackSave.mock.calls[0][0];
            expect(payload.id).toBe('t1');
            expect(payload).not.toHaveProperty('datePremiereN1');
            expect(payload).not.toHaveProperty('semainesN1');
        });

        it('saves kind and music fields for a musique', () => {
            render(<TrackScreen kind="musique"/>);
        openAdd();
            seedTags(TAGS);
            fillBasics();
            fireEvent.change(screen.getByLabelText('Artiste'), {target: {value: 'Goldman'}});
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Je te donne'}});
            fireEvent.change(screen.getByLabelText('Année'), {target: {value: '1985'}});
            fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

            expect(window.electronAPI.trackSave).toHaveBeenCalledWith(expect.objectContaining({
                kind: 'musique', artiste: 'Goldman', titre: 'Je te donne', annee: 1985,
            }));
        });

        it('shows validation errors for invalid music fields', () => {
            render(<TrackScreen kind="musique"/>);
        openAdd();
            seedTags(TAGS);
            fillBasics();
            fireEvent.change(screen.getByLabelText('Année'), {target: {value: '1800'}});
            fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

            expect(screen.getByText('L’année doit être un entier entre 1900 et 2100.')).toBeTruthy();
            expect(window.electronAPI.trackSave).not.toHaveBeenCalled();
        });

        it('prefills an empty name with "Artiste — Titre" on blur', () => {
            render(<TrackScreen kind="musique"/>);
        openAdd();
            fireEvent.change(screen.getByLabelText('Artiste'), {target: {value: 'Goldman'}});
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Je te donne'}});
            fireEvent.blur(screen.getByLabelText('Titre'));

            expect(screen.getByLabelText('Nom').value).toBe('Goldman — Je te donne');
        });

        it('does not overwrite an existing name on blur', () => {
            render(<TrackScreen kind="musique"/>);
        openAdd();
            fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Mon nom'}});
            fireEvent.change(screen.getByLabelText('Artiste'), {target: {value: 'Goldman'}});
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Je te donne'}});
            fireEvent.blur(screen.getByLabelText('Titre'));

            expect(screen.getByLabelText('Nom').value).toBe('Mon nom');
        });

        it('no longer offers a CSV import button', () => {
            render(<TrackScreen kind="musique"/>);
            expect(screen.queryByRole('button', {name: 'Importer un CSV'})).toBeNull();
        });
    });
});
