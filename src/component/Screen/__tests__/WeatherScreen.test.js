import '../../../lib/i18n';
import {act, render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import WeatherScreen from '../WeatherScreen';

const ITEM = {date: '1981-05-10', tmin: 3, tmax: 12, resume: 'Pluie', precipitations: 4.2};

function saveViaGuard(guardRef) {
    let saved;
    act(() => { saved = guardRef.current.save(); });
    return saved;
}

describe('WeatherScreen', () => {
    beforeEach(() => {
        window.electronAPI = {
            historicalEntriesList: jest.fn().mockResolvedValue({items: [ITEM], total: 1, page: 1, pageSize: 50, years: [1981]}),
            historicalEntriesFetch: jest.fn().mockResolvedValue({date: '1990-01-02', meteo: null, hit: null}),
            historicalEntriesSave: jest.fn().mockResolvedValue({}),
        };
    });

    async function renderScreen(guardRef) {
        render(<WeatherScreen guardRef={guardRef}/>);
        await screen.findByText(/Pluie/);
    }

    const form = () => screen.getByLabelText('Résumé').closest('form');

    function fillNew(date = '1990-01-02') {
        fireEvent.change(screen.getByLabelText('Date'), {target: {value: date}});
        fireEvent.change(screen.getByLabelText('Température min (°C)'), {target: {value: '1'}});
        fireEvent.change(screen.getByLabelText('Température max (°C)'), {target: {value: '5'}});
        fireEvent.change(screen.getByLabelText('Résumé'), {target: {value: 'Neige'}});
    }

    it('requests the meteo list and renders the rows', async () => {
        await renderScreen();

        expect(window.electronAPI.historicalEntriesList).toHaveBeenCalledWith({category: 'meteo', query: '', year: null, page: 1});
        expect(screen.getByText('10/05/1981')).toBeTruthy();
    });

    it('validates the fields like the day screen', async () => {
        await renderScreen();
        fireEvent.change(screen.getByLabelText('Date'), {target: {value: '1950-01-01'}});
        fireEvent.change(screen.getByLabelText('Température min (°C)'), {target: {value: '20'}});
        fireEvent.change(screen.getByLabelText('Température max (°C)'), {target: {value: '10'}});
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        expect(screen.getByText('La date doit être comprise entre le 01/01/1965 et aujourd\'hui.')).toBeTruthy();
        expect(screen.getByText('La température min doit être inférieure ou égale à la max.')).toBeTruthy();
        expect(screen.getByText('Le résumé est obligatoire.')).toBeTruthy();
        expect(window.electronAPI.historicalEntriesSave).not.toHaveBeenCalled();
    });

    it('checks the date is free then saves a new day', async () => {
        await renderScreen();
        fillNew();
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        await waitFor(() => expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({
            date: '1990-01-02', category: 'meteo', value: {tmin: 1, tmax: 5, resume: 'Neige', precipitations: null},
        }));
        expect(window.electronAPI.historicalEntriesFetch).toHaveBeenCalledWith('1990-01-02');
        await waitFor(() => expect(screen.getByLabelText('Résumé').value).toBe(''));
    });

    it('refuses to overwrite an existing day', async () => {
        window.electronAPI.historicalEntriesFetch.mockResolvedValue({date: '1990-01-02', meteo: {tmin: 0, tmax: 1, resume: 'x', precipitations: null}, hit: null});
        await renderScreen();
        fillNew();
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        expect(await screen.findByText('Cette date a déjà une météo : modifiez-la dans la liste.')).toBeTruthy();
        expect(window.electronAPI.historicalEntriesSave).not.toHaveBeenCalled();
        expect(screen.getByLabelText('Résumé').value).toBe('Neige');
    });

    it('edits an existing day with a locked date and without the existence check', async () => {
        await renderScreen();
        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
        expect(screen.getByLabelText('Date').disabled).toBe(true);
        fireEvent.change(screen.getByLabelText('Résumé'), {target: {value: 'Soleil'}});
        fireEvent.click(within(form()).getByRole('button', {name: 'Enregistrer'}));

        await waitFor(() => expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({
            date: '1981-05-10', category: 'meteo', value: {tmin: 3, tmax: 12, resume: 'Soleil', precipitations: 4.2},
        }));
        expect(window.electronAPI.historicalEntriesFetch).not.toHaveBeenCalled();
    });

    it('keeps the form and shows an error when the save rejects', async () => {
        window.electronAPI.historicalEntriesSave.mockRejectedValue(new Error('x'));
        await renderScreen();
        fillNew();
        fireEvent.click(within(form()).getByRole('button', {name: 'Ajouter'}));

        expect((await screen.findByRole('alert')).textContent).toBe("L'enregistrement a échoué.");
        expect(screen.getByLabelText('Résumé').value).toBe('Neige');
    });

    it('does not save twice on a double submit', async () => {
        await renderScreen();
        fillNew();
        fireEvent.submit(form());
        fireEvent.submit(form());

        await waitFor(() => expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalled());
        expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledTimes(1);
    });

    it('removes a day after confirmation by saving null', async () => {
        await renderScreen();
        fireEvent.click(screen.getByRole('button', {name: 'Supprimer'}));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Supprimer'}));

        await waitFor(() => expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({date: '1981-05-10', category: 'meteo', value: null}));
    });

    it('exposes a navigation guard', async () => {
        const guardRef = {current: null};
        await renderScreen(guardRef);
        expect(guardRef.current.isDirty()).toBe(false);
        fireEvent.change(screen.getByLabelText('Résumé'), {target: {value: 'x'}});
        expect(guardRef.current.isDirty()).toBe(true);
        expect(saveViaGuard(guardRef)).toBe(false);
    });
});
