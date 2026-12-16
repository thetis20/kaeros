import '../../../lib/i18n';
import {act, render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import RadioScreen from '../RadioScreen';

const ITEM = {date: '1981-05-04', artiste: 'Ottawan', titre: 'Hands Up'};

function saveViaGuard(guardRef) {
    let saved;
    act(() => { saved = guardRef.current.save(); });
    return saved;
}

describe('RadioScreen', () => {
    beforeEach(() => {
        window.electronAPI = {
            historicalEntriesList: jest.fn().mockResolvedValue({items: [ITEM], total: 1, page: 1, pageSize: 50, years: [1981]}),
            historicalEntriesFetch: jest.fn().mockResolvedValue({date: '1990-01-02', meteo: null, hit: null}),
            historicalEntriesSave: jest.fn().mockResolvedValue({}),
        };
    });

    async function renderScreen(guardRef) {
        render(<RadioScreen guardRef={guardRef}/>);
        await screen.findByText('Ottawan — Hands Up');
    }

    const form = () => screen.getByLabelText('Artiste').closest('form');

    function fillNew() {
        fireEvent.change(screen.getByLabelText('Semaine à partir du'), {target: {value: '1990-01-02'}});
        fireEvent.change(screen.getByLabelText('Artiste'), {target: {value: ' Kaoma '}});
        fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Lambada'}});
    }

    it('requests the hits list and renders the rows', async () => {
        await renderScreen();

        expect(window.electronAPI.historicalEntriesList).toHaveBeenCalledWith({category: 'hits', query: '', year: null, page: 1});
        expect(screen.getByText('Semaine du 04/05/1981')).toBeTruthy();
    });

    it('validates required fields and the date range', async () => {
        await renderScreen();
        fireEvent.change(screen.getByLabelText('Semaine à partir du'), {target: {value: '1950-01-01'}});
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        expect(screen.getByText('La date doit être comprise entre le 01/01/1965 et aujourd\'hui.')).toBeTruthy();
        expect(screen.getByText("L'artiste est obligatoire.")).toBeTruthy();
        expect(screen.getByText('Le titre est obligatoire.')).toBeTruthy();
    });

    it('saves a new number one after checking the week is free', async () => {
        await renderScreen();
        fillNew();
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        await waitFor(() => expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({
            date: '1990-01-02', category: 'hits', value: {artiste: 'Kaoma', titre: 'Lambada'},
        }));
        await waitFor(() => expect(screen.getByLabelText('Artiste').value).toBe(''));
    });

    it('refuses when a hit already starts on that date', async () => {
        window.electronAPI.historicalEntriesFetch.mockResolvedValue({date: '1990-01-02', meteo: null, hit: {date: '1990-01-02', artiste: 'A', titre: 'B'}});
        await renderScreen();
        fillNew();
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        expect(await screen.findByText('Cette semaine a déjà un n°1 : modifiez-le dans la liste.')).toBeTruthy();
        expect(window.electronAPI.historicalEntriesSave).not.toHaveBeenCalled();
    });

    it('allows adding when the covering hit starts on another date', async () => {
        window.electronAPI.historicalEntriesFetch.mockResolvedValue({date: '1990-01-02', meteo: null, hit: {date: '1989-12-28', artiste: 'A', titre: 'B'}});
        await renderScreen();
        fillNew();
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        await waitFor(() => expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledTimes(1));
    });

    it('edits with a locked date', async () => {
        await renderScreen();
        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
        expect(screen.getByLabelText('Semaine à partir du').disabled).toBe(true);
        fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'Hands Up!'}});
        fireEvent.click(within(form()).getByRole('button', {name: 'Enregistrer'}));

        await waitFor(() => expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({
            date: '1981-05-04', category: 'hits', value: {artiste: 'Ottawan', titre: 'Hands Up!'},
        }));
        expect(window.electronAPI.historicalEntriesFetch).not.toHaveBeenCalled();
    });

    it('keeps the form and shows an error when the save rejects', async () => {
        window.electronAPI.historicalEntriesSave.mockRejectedValue(new Error('x'));
        await renderScreen();
        fillNew();
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        expect((await screen.findByRole('alert')).textContent).toBe("L'enregistrement a échoué.");
        expect(screen.getByLabelText('Titre').value).toBe('Lambada');
    });

    it('removes after confirmation by saving null', async () => {
        await renderScreen();
        fireEvent.click(screen.getByRole('button', {name: 'Supprimer'}));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Supprimer'}));

        await waitFor(() => expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({date: '1981-05-04', category: 'hits', value: null}));
    });

    it('exposes a navigation guard', async () => {
        const guardRef = {current: null};
        await renderScreen(guardRef);
        fireEvent.change(screen.getByLabelText('Titre'), {target: {value: 'x'}});
        expect(guardRef.current.isDirty()).toBe(true);
        expect(saveViaGuard(guardRef)).toBe(false);
    });
});
