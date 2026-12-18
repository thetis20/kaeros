import '../../../lib/i18n';
import {act, render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import RadioScreen from '../RadioScreen';

const ITEM = {date: '1981-05-04', fin: '1981-06-01', artiste: 'Ottawan', titre: 'Hands Up', semaines: 5};

function saveViaGuard(guardRef) {
    let saved;
    act(() => { saved = guardRef.current.save(); });
    return saved;
}

describe('RadioScreen', () => {
    beforeEach(() => {
        window.electronAPI = {
            historicalEntriesList: jest.fn().mockResolvedValue({items: [ITEM], total: 1, page: 1, pageSize: 50, years: [1981]}),
            historicalEntriesFetch: jest.fn(),
            numberOneRunSave: jest.fn().mockResolvedValue({manifest: {}}),
            trackFetch: jest.fn(),
        };
    });

    async function renderScreen(guardRef) {
        render(<RadioScreen guardRef={guardRef}/>);
        await screen.findByText('Ottawan — Hands Up');
    }

    async function renderAdd(guardRef) {
        await renderScreen(guardRef);
        fireEvent.click(screen.getByRole('button', {name: 'Ajouter un n°1'}));
    }

    const form = () => screen.getByLabelText('Artiste').closest('form');
    const submit = (name = 'Ajouter') => fireEvent.click(within(form()).getByRole('button', {name}));
    const setWeeks = (value) => fireEvent.change(screen.getByLabelText('Nombre de semaines n°1'), {target: {value}});

    function fillNew() {
        fireEvent.change(screen.getByLabelText('Semaine à partir du'), {target: {value: '1990-01-02'}});
        fireEvent.change(screen.getByLabelText('Artiste'), {target: {value: ' Kaoma '}});
        fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Lambada'}});
    }

    it('requests the hits list and renders the run pill', async () => {
        await renderScreen();

        expect(window.electronAPI.historicalEntriesList).toHaveBeenCalledWith({category: 'hits', query: '', year: null, page: 1});
        expect(screen.getByText('Semaine à partir du 04/05/1981 · 5 semaines n°1')).toBeTruthy();
    });

    it('uses the singular for a one-week run', async () => {
        window.electronAPI.historicalEntriesList.mockResolvedValue({items: [{...ITEM, fin: ITEM.date, semaines: 1}], total: 1, page: 1, pageSize: 50, years: [1981]});
        await renderScreen();

        expect(screen.getByText('Semaine à partir du 04/05/1981 · 1 semaine n°1')).toBeTruthy();
    });

    it('defaults the weeks field to 1', async () => {
        await renderAdd();
        const input = screen.getByLabelText('Nombre de semaines n°1');

        expect(input.type).toBe('number');
        expect(input.min).toBe('1');
        expect(input.value).toBe('1');
    });

    it('validates required fields and the date range', async () => {
        await renderAdd();
        fireEvent.change(screen.getByLabelText('Semaine à partir du'), {target: {value: '1950-01-01'}});
        submit();

        expect(screen.getByText('La date doit être comprise entre le 01/01/1965 et aujourd\'hui.')).toBeTruthy();
        expect(screen.getByText("L'artiste est obligatoire.")).toBeTruthy();
        expect(screen.getByText('Le titre est obligatoire.')).toBeTruthy();
    });

    it.each(['0', '-2', '1.5', ''])('refuses an invalid number of weeks (%p)', async (value) => {
        await renderAdd();
        fillNew();
        setWeeks(value);
        submit();

        expect(screen.getByText('Le nombre de semaines doit être un entier supérieur ou égal à 1.')).toBeTruthy();
        expect(window.electronAPI.numberOneRunSave).not.toHaveBeenCalled();
    });

    it('refuses a run whose last week goes past today', async () => {
        await renderAdd();
        fillNew();
        setWeeks('100000');
        submit();

        expect(screen.getByText('La dernière semaine ne peut pas dépasser aujourd\'hui.')).toBeTruthy();
        expect(window.electronAPI.numberOneRunSave).not.toHaveBeenCalled();
    });

    it('saves a new run with the number of weeks', async () => {
        await renderAdd();
        fillNew();
        setWeeks('3');
        submit();

        await waitFor(() => expect(window.electronAPI.numberOneRunSave).toHaveBeenCalledWith({
            date: '1990-01-02', editing: false, value: {artiste: 'Kaoma', titre: 'Lambada', semaines: 3, trackId: null},
        }));
        await waitFor(() => expect(screen.queryByLabelText('Artiste')).toBeNull());
        expect(window.electronAPI.historicalEntriesFetch).not.toHaveBeenCalled();
    });

    describe('conflict', () => {
        const CONFLICT = {date: '1990-01-09', artiste: 'SDM & Ninho', titre: 'Jefe'};
        const MESSAGE = 'Ces semaines chevauchent le n°1 « SDM & Ninho — Jefe » à partir du 09/01/1990.';

        async function provokeConflict() {
            window.electronAPI.numberOneRunSave.mockResolvedValue({conflict: CONFLICT});
            await renderAdd();
            fillNew();
            setWeeks('3');
            submit();
            await screen.findByText(MESSAGE);
        }

        it('keeps the form and names the conflicting number one', async () => {
            await provokeConflict();

            expect(screen.getByLabelText('Titre').value).toBe('Lambada');
            expect(screen.getByLabelText('Nombre de semaines n°1').value).toBe('3');
            expect(screen.queryByText("L'enregistrement a échoué.")).toBeNull();
        });

        it('clears when the weeks change', async () => {
            await provokeConflict();
            setWeeks('2');

            expect(screen.queryByText(MESSAGE)).toBeNull();
        });

        it('clears when the date changes', async () => {
            await provokeConflict();
            fireEvent.change(screen.getByLabelText('Semaine à partir du'), {target: {value: '1990-01-03'}});

            expect(screen.queryByText(MESSAGE)).toBeNull();
        });

        it('stays when another field changes', async () => {
            await provokeConflict();
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Lambada 2'}});

            expect(screen.getByText(MESSAGE)).toBeTruthy();
        });
    });

    describe('editing', () => {
        const edit = () => fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));

        it('prefills the run, locks the date and saves', async () => {
            await renderScreen();
            edit();

            expect(screen.getByText('Modifier le n°1 à partir du 04/05/1981')).toBeTruthy();
            expect(screen.getByLabelText('Semaine à partir du').disabled).toBe(true);
            expect(screen.getByLabelText('Nombre de semaines n°1').value).toBe('5');
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Hands Up!'}});
            submit('Enregistrer');

            await waitFor(() => expect(window.electronAPI.numberOneRunSave).toHaveBeenCalledWith({
                date: '1981-05-04', editing: true, value: {artiste: 'Ottawan', titre: 'Hands Up!', semaines: 5, trackId: null},
            }));
            expect(window.electronAPI.historicalEntriesFetch).not.toHaveBeenCalled();
        });

        it('allows reducing the run without any date check', async () => {
            await renderScreen();
            edit();
            setWeeks('2');
            submit('Enregistrer');

            await waitFor(() => expect(window.electronAPI.numberOneRunSave).toHaveBeenCalledWith(expect.objectContaining({
                value: expect.objectContaining({semaines: 2}),
            })));
        });

        it('allows extending while the new last week is not after today', async () => {
            await renderScreen();
            edit();
            setWeeks('6');
            submit('Enregistrer');

            await waitFor(() => expect(window.electronAPI.numberOneRunSave).toHaveBeenCalledTimes(1));
        });

        it('refuses extending past today', async () => {
            await renderScreen();
            edit();
            setWeeks('100000');
            submit('Enregistrer');

            expect(screen.getByText('La dernière semaine ne peut pas dépasser aujourd\'hui.')).toBeTruthy();
            expect(window.electronAPI.numberOneRunSave).not.toHaveBeenCalled();
        });

        it('is dirty only once the prefilled form changes', async () => {
            const guardRef = {current: null};
            await renderScreen(guardRef);
            edit();
            expect(guardRef.current.isDirty()).toBe(false);
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Hands Up!'}});

            expect(guardRef.current.isDirty()).toBe(true);
        });

        it('closes the dialog after a successful save', async () => {
            await renderScreen();
            edit();
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Hands Up!'}});
            submit('Enregistrer');

            await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        });
    });

    describe('dialog', () => {
        it('does not show the form by default', async () => {
            await renderScreen();

            expect(screen.queryByRole('dialog')).toBeNull();
            expect(screen.queryByLabelText('Artiste')).toBeNull();
        });

        it('opens an empty form from the add button', async () => {
            await renderAdd();

            expect(within(screen.getByRole('dialog')).getByText('Ajouter un n°1')).toBeTruthy();
            expect(screen.getByLabelText('Artiste').value).toBe('');
        });

        it('closes on cancel when nothing changed', async () => {
            await renderAdd();
            fireEvent.click(within(form()).getByRole('button', {name: 'Annuler'}));

            expect(screen.queryByRole('dialog')).toBeNull();
        });

        it('asks before closing with unsaved changes and discards on demand', async () => {
            await renderAdd();
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'x'}});
            fireEvent.click(within(form()).getByRole('button', {name: 'Annuler'}));

            expect(screen.getAllByRole('dialog')).toHaveLength(2);
            fireEvent.click(screen.getByRole('button', {name: 'Continuer sans enregistrer'}));
            expect(screen.queryByRole('dialog')).toBeNull();
            fireEvent.click(screen.getByRole('button', {name: 'Ajouter un n°1'}));
            expect(screen.getByLabelText('Titre').value).toBe('');
        });

        it('closes after a successful save', async () => {
            await renderAdd();
            fillNew();
            submit();

            await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        });

        it('stays open on a validation error', async () => {
            await renderAdd();
            submit();

            expect(screen.getByRole('dialog')).toBeTruthy();
        });

        it('stays open on a conflict', async () => {
            window.electronAPI.numberOneRunSave.mockResolvedValue({conflict: {date: '1990-01-09', artiste: 'A', titre: 'B'}});
            await renderAdd();
            fillNew();
            submit();
            await screen.findByText(/chevauchent/);

            expect(screen.getByRole('dialog')).toBeTruthy();
        });
    });

    it('keeps the form and shows an error when the save rejects', async () => {
        window.electronAPI.numberOneRunSave.mockRejectedValue(new Error('x'));
        await renderAdd();
        fillNew();
        submit();

        expect((await screen.findByRole('alert')).textContent).toBe("L'enregistrement a échoué.");
        expect(screen.getByLabelText('Titre').value).toBe('Lambada');
    });

    it('removes the whole run after confirmation', async () => {
        await renderScreen();
        fireEvent.click(screen.getByRole('button', {name: 'Supprimer'}));
        const dialog = screen.getByRole('dialog');
        expect(within(dialog).getByText('Supprimer le n°1 à partir du 04/05/1981 (5 semaines) ?')).toBeTruthy();
        fireEvent.click(within(dialog).getByRole('button', {name: 'Supprimer'}));

        await waitFor(() => expect(window.electronAPI.numberOneRunSave).toHaveBeenCalledWith({date: '1981-05-04', editing: true, value: null}));
    });

    it('uses the singular in the delete confirmation', async () => {
        window.electronAPI.historicalEntriesList.mockResolvedValue({items: [{...ITEM, fin: ITEM.date, semaines: 1}], total: 1, page: 1, pageSize: 50, years: [1981]});
        await renderScreen();
        fireEvent.click(screen.getByRole('button', {name: 'Supprimer'}));

        expect(within(screen.getByRole('dialog')).getByText('Supprimer le n°1 à partir du 04/05/1981 (1 semaine) ?')).toBeTruthy();
    });

    it('exposes a navigation guard', async () => {
        const guardRef = {current: null};
        await renderAdd(guardRef);
        fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'x'}});
        expect(guardRef.current.isDirty()).toBe(true);
        expect(saveViaGuard(guardRef)).toBe(false);
    });

    it('treats a changed number of weeks as dirty', async () => {
        const guardRef = {current: null};
        await renderAdd(guardRef);
        setWeeks('2');

        expect(guardRef.current.isDirty()).toBe(true);
    });
    describe('linked track', () => {
        const TRACKS = [
            {id: 't1', name: 'lambada.mp3', kind: 'musique', artiste: 'Kaoma', titre: 'Lambada'},
            {id: 't2', name: 'hands.mp3', kind: 'musique', artiste: 'Ottawan', titre: 'Hands Up'},
            {id: 't3', name: 'Zèbre.mp3', kind: 'musique'},
            {id: 't4', name: 'klaxon.mp3', kind: 'bruitage', artiste: 'Kaoma', titre: 'Klaxon'},
        ];
        const sendTracks = (tracks = TRACKS) => act(() => { document.dispatchEvent(new CustomEvent('track-onchange', {detail: tracks})); });
        const search = (value) => {
            const input = screen.getByLabelText('Musique reliée');
            fireEvent.focus(input);
            fireEvent.change(input, {target: {value}});
        };
        const pick = (label) => fireEvent.mouseDown(screen.getByRole('button', {name: label}));
        const edit = () => fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));

        it('fetches tracks on mount', async () => {
            await renderScreen();

            expect(window.electronAPI.trackFetch).toHaveBeenCalled();
        });

        it('searches without case or accents and excludes sound effects', async () => {
            await renderAdd();
            sendTracks();
            search('ZEBRE');
            expect(screen.getByRole('button', {name: 'Zèbre.mp3'})).toBeTruthy();
            expect(screen.queryByRole('button', {name: 'Kaoma — Lambada'})).toBeNull();

            search('kaoma');
            expect(screen.getByRole('button', {name: 'Kaoma — Lambada'})).toBeTruthy();
            expect(screen.queryByText(/Klaxon/)).toBeNull();
            expect(screen.getAllByRole('button').filter((b) => b.className === 'tag-multiselect-option')).toHaveLength(1);
        });

        it('requires every word to match and shows the empty text', async () => {
            await renderAdd();
            sendTracks();
            search('lambada hands');

            expect(screen.getByText('Aucune musique trouvée.')).toBeTruthy();
        });

        it('selects a track, fills blank artist and title, and saves its id', async () => {
            await renderAdd();
            sendTracks();
            fireEvent.change(screen.getByLabelText('Semaine à partir du'), {target: {value: '1990-01-02'}});
            search('lamb');
            pick('Kaoma — Lambada');

            expect(screen.getByLabelText('Artiste').value).toBe('Kaoma');
            expect(screen.getByLabelText('Titre').value).toBe('Lambada');
            expect(screen.queryByLabelText('Musique reliée')).toBeNull();
            submit();

            await waitFor(() => expect(window.electronAPI.numberOneRunSave).toHaveBeenCalledWith({
                date: '1990-01-02', editing: false, value: {artiste: 'Kaoma', titre: 'Lambada', semaines: 1, trackId: 't1'},
            }));
        });

        it('clears the errors of the fields it fills', async () => {
            await renderAdd();
            sendTracks();
            submit();
            expect(screen.getByText("L'artiste est obligatoire.")).toBeTruthy();
            search('lamb');
            pick('Kaoma — Lambada');

            expect(screen.queryByText("L'artiste est obligatoire.")).toBeNull();
            expect(screen.queryByText('Le titre est obligatoire.')).toBeNull();
        });

        it('does not overwrite filled fields', async () => {
            await renderAdd();
            sendTracks();
            fireEvent.change(screen.getByLabelText('Artiste'), {target: {value: 'Autre'}});
            search('lamb');
            pick('Kaoma — Lambada');

            expect(screen.getByLabelText('Artiste').value).toBe('Autre');
            expect(screen.getByLabelText('Titre').value).toBe('Lambada');
        });

        it('removing the link keeps artist and title', async () => {
            await renderAdd();
            sendTracks();
            search('lamb');
            pick('Kaoma — Lambada');
            fireEvent.click(screen.getByRole('button', {name: 'Retirer le lien avec Kaoma — Lambada'}));

            expect(screen.getByLabelText('Musique reliée')).toBeTruthy();
            expect(screen.getByLabelText('Artiste').value).toBe('Kaoma');
            expect(screen.getByLabelText('Titre').value).toBe('Lambada');
        });

        it('shows an existing link when editing and sends null after unlinking', async () => {
            window.electronAPI.historicalEntriesList.mockResolvedValue({items: [{...ITEM, trackId: 't2'}], total: 1, page: 1, pageSize: 50, years: [1981]});
            await renderScreen();
            sendTracks();
            edit();

            expect(screen.getByRole('button', {name: 'Retirer le lien avec Ottawan — Hands Up'})).toBeTruthy();
            fireEvent.click(screen.getByRole('button', {name: 'Retirer le lien avec Ottawan — Hands Up'}));
            submit('Enregistrer');

            await waitFor(() => expect(window.electronAPI.numberOneRunSave).toHaveBeenCalledWith({
                date: '1981-05-04', editing: true, value: {artiste: 'Ottawan', titre: 'Hands Up', semaines: 5, trackId: null},
            }));
        });

        it('keeps the link id when saving an edit untouched', async () => {
            window.electronAPI.historicalEntriesList.mockResolvedValue({items: [{...ITEM, trackId: 't2'}], total: 1, page: 1, pageSize: 50, years: [1981]});
            await renderScreen();
            sendTracks();
            edit();
            submit('Enregistrer');

            await waitFor(() => expect(window.electronAPI.numberOneRunSave).toHaveBeenCalledWith(expect.objectContaining({
                value: expect.objectContaining({trackId: 't2'}),
            })));
        });

        it('shows an empty search when the link is dangling', async () => {
            window.electronAPI.historicalEntriesList.mockResolvedValue({items: [{...ITEM, trackId: 'gone'}], total: 1, page: 1, pageSize: 50, years: [1981]});
            await renderScreen();
            sendTracks();
            edit();

            expect(screen.getByLabelText('Musique reliée').value).toBe('');
        });

        it('shows the linked pill only for an existing music track', async () => {
            window.electronAPI.historicalEntriesList.mockResolvedValue({items: [
                {...ITEM, trackId: 't2'},
                {...ITEM, date: '1982-01-04', artiste: 'B', titre: 'b', trackId: 'gone'},
                {...ITEM, date: '1983-01-04', artiste: 'C', titre: 'c', trackId: 't4'},
                {...ITEM, date: '1984-01-04', artiste: 'D', titre: 'd'},
            ], total: 4, page: 1, pageSize: 50, years: [1981]});
            await renderScreen();
            sendTracks();

            const rows = Array.from(document.querySelectorAll('.step-row'));
            expect(rows.map((row) => within(row).queryByText('Musique reliée') !== null)).toEqual([true, false, false, false]);
        });

        it('does not submit the form on Enter in the search input', async () => {
            await renderAdd();
            sendTracks();
            const input = screen.getByLabelText('Musique reliée');
            const proceed = fireEvent.keyDown(input, {key: 'Enter', code: 'Enter'});

            expect(proceed).toBe(false);
        });

        it('treats a selected link as dirty', async () => {
            const guardRef = {current: null};
            await renderAdd(guardRef);
            sendTracks();
            search('hands');
            pick('Ottawan — Hands Up');

            expect(guardRef.current.isDirty()).toBe(true);
        });
    });
});
