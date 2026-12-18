import '../../../lib/i18n';
import {act, render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import EventScreen from '../EventScreen';

const JO = {
    id: 'e1', titre: 'JO 2024', description: 'Paris', debut: '2024-07-26', heureDebut: '20:00', fin: '2024-08-11', heureFin: null,
    afficherDu: '2024-06-26', afficherAu: '2024-08-31', tags: ['Sport'], score: 9,
};

function listResult(items = [JO], over = {}) {
    return {items, total: items.length, page: 1, pageSize: 50, years: [2024], tags: ['Sport'], ...over};
}

function saveViaGuard(guardRef) {
    let saved;
    act(() => { saved = guardRef.current.save(); });
    return saved;
}

describe('EventScreen', () => {
    beforeEach(() => {
        window.electronAPI = {
            datedEventsList: jest.fn().mockResolvedValue(listResult()),
            datedEventSave: jest.fn().mockResolvedValue({}),
            datedEventRemove: jest.fn().mockResolvedValue(true),
        };
    });

    async function renderScreen(guardRef) {
        render(<EventScreen guardRef={guardRef}/>);
        await screen.findByText('JO 2024');
    }

    async function renderAdd(guardRef) {
        await renderScreen(guardRef);
        fireEvent.click(screen.getByRole('button', {name: 'Ajouter un événement'}));
    }

    const form = () => screen.getByLabelText('Titre').closest('form');

    it('lists events with period, description and tag pills', async () => {
        await renderScreen();

        expect(screen.getByText('26/07/2024 20:00 → 11/08/2024')).toBeTruthy();
        expect(screen.getByText(/Paris/)).toBeTruthy();
        expect(within(screen.getByText('JO 2024').closest('.step-row')).getByText('Sport')).toBeTruthy();
    });

    it('refuses an invalid event and shows the errors', async () => {
        await renderAdd();
        fireEvent.change(screen.getByLabelText('Date'), {target: {value: '2024-07-26'}});
        fireEvent.change(screen.getByLabelText('Date de fin'), {target: {value: '2024-07-01'}});
        fireEvent.change(screen.getByLabelText('Afficher à partir du'), {target: {value: '2024-08-01'}});
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        expect(screen.getByText('Le titre est obligatoire.')).toBeTruthy();
        expect(screen.getByText('La fin doit être après le début.')).toBeTruthy();
        expect(screen.getByText("L'affichage doit commencer au plus tard le jour de l'événement.")).toBeTruthy();
        expect(window.electronAPI.datedEventSave).not.toHaveBeenCalled();
    });

    it('creates an event with a typed tag and closes the dialog once saved', async () => {
        await renderAdd();
        fireEvent.change(screen.getByLabelText('Titre'), {target: {value: ' Coupe du monde '}});
        fireEvent.change(screen.getByLabelText('Date'), {target: {value: '2022-11-20'}});
        const input = screen.getByPlaceholderText('Rechercher ou créer un tag');
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: 'Football'}});
        fireEvent.mouseDown(screen.getByRole('button', {name: 'Créer « Football »'}));
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        await waitFor(() => expect(window.electronAPI.datedEventSave).toHaveBeenCalledTimes(1));
        expect(window.electronAPI.datedEventSave).toHaveBeenCalledWith({
            titre: 'Coupe du monde', description: '', debut: '2022-11-20', heureDebut: null, fin: null, heureFin: null,
            afficherDu: null, afficherAu: null, tags: ['Football'],
        });
        await waitFor(() => expect(screen.queryByLabelText('Titre')).toBeNull());
    });

    it('keeps the form and shows an error when the save rejects', async () => {
        window.electronAPI.datedEventSave.mockRejectedValue(new Error('x'));
        await renderAdd();
        fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'A'}});
        fireEvent.change(screen.getByLabelText('Date'), {target: {value: '2022-11-20'}});
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        expect((await screen.findByRole('alert')).textContent).toBe("L'enregistrement a échoué.");
        expect(screen.getByLabelText('Titre').value).toBe('A');
    });

    it('does not submit twice while a save is in flight', async () => {
        let resolve;
        window.electronAPI.datedEventSave.mockImplementation(() => new Promise((r) => { resolve = r; }));
        await renderAdd();
        fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'A'}});
        fireEvent.change(screen.getByLabelText('Date'), {target: {value: '2022-11-20'}});
        fireEvent.submit(form());
        fireEvent.submit(form());

        await waitFor(() => expect(window.electronAPI.datedEventSave).toHaveBeenCalled());
        fireEvent.submit(form());
        expect(window.electronAPI.datedEventSave).toHaveBeenCalledTimes(1);
        resolve({});
        await waitFor(() => expect(screen.queryByLabelText('Titre')).toBeNull());
    });

    it('edits an event keeping its id and score', async () => {
        await renderScreen();
        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
        expect(screen.getByLabelText('Titre').value).toBe('JO 2024');
        fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'JO Paris 2024'}});
        fireEvent.click(within(form()).getByRole('button', {name: 'Enregistrer'}));

        await waitFor(() => expect(window.electronAPI.datedEventSave).toHaveBeenCalledWith(expect.objectContaining({
            id: 'e1', score: 9, titre: 'JO Paris 2024', fin: '2024-08-11', heureDebut: '20:00', afficherAu: '2024-08-31', tags: ['Sport'],
        })));
    });

    it('removes an event after confirmation', async () => {
        await renderScreen();
        fireEvent.click(screen.getByRole('button', {name: 'Supprimer'}));
        const dialog = screen.getByRole('dialog');
        expect(window.electronAPI.datedEventRemove).not.toHaveBeenCalled();
        fireEvent.click(within(dialog).getByRole('button', {name: 'Supprimer'}));

        await waitFor(() => expect(window.electronAPI.datedEventRemove).toHaveBeenCalledWith('e1'));
    });

    it('filters by tag and year and pages', async () => {
        window.electronAPI.datedEventsList.mockResolvedValue(listResult([JO], {total: 120}));
        await renderScreen();

        fireEvent.click(screen.getByRole('button', {name: 'Sport'}));
        await waitFor(() => expect(window.electronAPI.datedEventsList).toHaveBeenLastCalledWith({query: '', year: null, tag: 'Sport', page: 1}));
        fireEvent.change(screen.getByLabelText('Année'), {target: {value: '2024'}});
        await waitFor(() => expect(window.electronAPI.datedEventsList).toHaveBeenLastCalledWith({query: '', year: 2024, tag: 'Sport', page: 1}));
        fireEvent.click(screen.getByRole('button', {name: 'Page suivante'}));
        await waitFor(() => expect(window.electronAPI.datedEventsList).toHaveBeenLastCalledWith({query: '', year: 2024, tag: 'Sport', page: 2}));
    });

    it('keeps the draft when the list reloads', async () => {
        await renderAdd();
        fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Brouillon'}});

        act(() => { document.dispatchEvent(new Event('dated-events-onchange')); });
        await waitFor(() => expect(window.electronAPI.datedEventsList).toHaveBeenCalledTimes(2));

        expect(screen.getByLabelText('Titre').value).toBe('Brouillon');
    });

    it('registers a navigation guard: dirty draft, invalid save refused, valid save started', async () => {
        const guardRef = {current: null};
        await renderAdd(guardRef);
        expect(guardRef.current.isDirty()).toBe(false);

        fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'A'}});
        expect(guardRef.current.isDirty()).toBe(true);
        expect(saveViaGuard(guardRef)).toBe(false);

        fireEvent.change(screen.getByLabelText('Date'), {target: {value: '2022-11-20'}});
        expect(saveViaGuard(guardRef)).toBe(true);
        await waitFor(() => expect(window.electronAPI.datedEventSave).toHaveBeenCalledTimes(1));
    });

    describe('dialog', () => {
        it('does not show the form by default', async () => {
            await renderScreen();

            expect(screen.queryByRole('dialog')).toBeNull();
            expect(screen.queryByLabelText('Titre')).toBeNull();
        });

        it('opens an empty form from the add button', async () => {
            await renderAdd();

            expect(within(screen.getByRole('dialog')).getByText('Ajouter un événement')).toBeTruthy();
            expect(screen.getByLabelText('Titre').value).toBe('');
        });

        it('opens the edit dialog prefilled, not dirty until changed', async () => {
            const guardRef = {current: null};
            await renderScreen(guardRef);
            fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));

            expect(within(screen.getByRole('dialog')).getByText("Modifier l'événement")).toBeTruthy();
            expect(screen.getByLabelText('Titre').value).toBe('JO 2024');
            expect(guardRef.current.isDirty()).toBe(false);
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'JO'}});
            expect(guardRef.current.isDirty()).toBe(true);
        });

        it('closes after a successful edit', async () => {
            await renderScreen();
            fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
            fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'JO Paris'}});
            fireEvent.click(within(form()).getByRole('button', {name: 'Enregistrer'}));

            await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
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
            fireEvent.click(screen.getByRole('button', {name: 'Ajouter un événement'}));
            expect(screen.getByLabelText('Titre').value).toBe('');
        });

        it('stays open on a validation error', async () => {
            await renderAdd();
            fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

            expect(screen.getByRole('dialog')).toBeTruthy();
        });

        it('closes the tag suggestions on the first Escape and the dialog on the second', async () => {
            await renderAdd();
            const input = screen.getByPlaceholderText('Rechercher ou créer un tag');
            fireEvent.focus(input);
            fireEvent.keyDown(input, {key: 'Escape'});

            expect(screen.getByRole('dialog')).toBeTruthy();

            fireEvent.keyDown(input, {key: 'Escape'});

            expect(screen.queryByRole('dialog')).toBeNull();
        });
    });
});
