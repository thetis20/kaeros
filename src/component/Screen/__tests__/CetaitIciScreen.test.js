import '../../../lib/i18n';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import CetaitIciScreen from '../CetaitIciScreen';

const ENTRIES = {
    date: '1981-05-10',
    meteo: {tmin: 3, tmax: 12, resume: 'Pluie', precipitations: 4.2},
    evenements: [{score: 5, texte: 'Mitterrand élu'}],
    films: [{score: 7, titre: 'Les Uns et les Autres', realisateurs: 'Lelouch'}],
    hit: {date: '1981-05-04', artiste: 'Ottawan', titre: 'Hands Up'},
};

describe('CetaitIciScreen', () => {
    beforeEach(() => {
        window.electronAPI = {
            historicalEntriesFetch: jest.fn().mockResolvedValue(ENTRIES),
            historicalEntriesSave: jest.fn().mockResolvedValue({}),
        };
    });

    async function renderOnDate(entries = ENTRIES) {
        window.electronAPI.historicalEntriesFetch.mockResolvedValue(entries);
        render(<CetaitIciScreen/>);
        fireEvent.change(screen.getByLabelText('Date'), {target: {value: entries.date}});
        await screen.findByDisplayValue('Pluie');
    }

    it('loads the entries of the chosen date', async () => {
        await renderOnDate();

        expect(window.electronAPI.historicalEntriesFetch).toHaveBeenCalledWith('1981-05-10');
        expect(screen.getByText('Mitterrand élu')).toBeTruthy();
        expect(screen.getByText('Ottawan — Hands Up')).toBeTruthy();
        expect(screen.getByText('Semaine du 04/05/1981')).toBeTruthy();
    });

    it('refuses an invalid meteo and shows the errors', async () => {
        await renderOnDate();
        fireEvent.change(screen.getByLabelText('Température min (°C)'), {target: {value: '20'}});
        fireEvent.click(within(screen.getByText('Météo').closest('form')).getByRole('button', {name: 'Enregistrer'}));

        expect(screen.getByText('La température min doit être inférieure ou égale à la max.')).toBeTruthy();
        expect(window.electronAPI.historicalEntriesSave).not.toHaveBeenCalled();
    });

    it('saves the meteo', async () => {
        await renderOnDate();
        fireEvent.change(screen.getByLabelText('Résumé'), {target: {value: 'Soleil'}});
        fireEvent.click(within(screen.getByText('Météo').closest('form')).getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({
            date: '1981-05-10', category: 'meteo', value: {tmin: 3, tmax: 12, resume: 'Soleil', precipitations: 4.2},
        });
    });

    it('deletes the meteo after confirmation', async () => {
        await renderOnDate();
        fireEvent.click(within(screen.getByText('Météo').closest('form')).getByRole('button', {name: 'Supprimer'}));
        expect(window.electronAPI.historicalEntriesSave).not.toHaveBeenCalled();
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Supprimer'}));

        expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({date: '1981-05-10', category: 'meteo', value: null});
    });

    it('adds an event by saving the full list', async () => {
        await renderOnDate();
        expect(screen.queryByLabelText('Score')).toBeNull();
        fireEvent.change(screen.getByLabelText('Texte'), {target: {value: 'Nouveau'}});
        fireEvent.click(within(screen.getByText('Événements').closest('.card')).getByRole('button', {name: 'Ajouter'}));

        expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({
            date: '1981-05-10', category: 'evenements', value: [{score: 5, texte: 'Mitterrand élu'}, {score: 0, texte: 'Nouveau'}],
        });
    });

    it('rejects an event without text', async () => {
        await renderOnDate();
        fireEvent.click(within(screen.getByText('Événements').closest('.card')).getByRole('button', {name: 'Ajouter'}));

        expect(screen.getByText('Le texte est obligatoire.')).toBeTruthy();
        expect(window.electronAPI.historicalEntriesSave).not.toHaveBeenCalled();
    });

    it('edits a film inline', async () => {
        await renderOnDate();
        const card = screen.getByText('Films').closest('.card');
        fireEvent.click(within(card).getByRole('button', {name: 'Modifier'}));
        fireEvent.change(card.querySelector('#films-edit-titre'), {target: {value: 'Autre'}});
        fireEvent.click(within(card).getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({
            date: '1981-05-10', category: 'films', value: [{score: 7, titre: 'Autre', realisateurs: 'Lelouch'}],
        });
    });

    it('deletes a film after confirmation by saving an empty list', async () => {
        await renderOnDate();
        const card = screen.getByText('Films').closest('.card');
        fireEvent.click(within(card).getByRole('button', {name: 'Supprimer'}));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Supprimer'}));

        expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({date: '1981-05-10', category: 'films', value: []});
    });

    it('offers a new week when the hit starts on another date', async () => {
        await renderOnDate();
        fireEvent.click(screen.getByRole('button', {name: 'Nouvelle semaine à partir de cette date'}));
        fireEvent.change(screen.getByLabelText('Artiste'), {target: {value: 'Queen'}});
        fireEvent.change(screen.getByLabelText('Titre', {selector: '#hit-titre'}), {target: {value: 'Flash'}});
        const form = screen.getByLabelText('Artiste').closest('form');
        fireEvent.click(within(form).getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({
            date: '1981-05-10', category: 'hits', value: {artiste: 'Queen', titre: 'Flash'},
        });
    });

    it('modifies and deletes the hit when it starts on the screen date', async () => {
        await renderOnDate({...ENTRIES, hit: {...ENTRIES.hit, date: '1981-05-10'}});
        const card = screen.getByText('N°1').closest('.card');
        expect(within(card).queryByRole('button', {name: 'Nouvelle semaine à partir de cette date'})).toBeNull();
        fireEvent.click(within(card).getByRole('button', {name: 'Supprimer'}));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Supprimer'}));

        expect(window.electronAPI.historicalEntriesSave).toHaveBeenCalledWith({date: '1981-05-10', category: 'hits', value: null});
    });

    it('shows a generic error when the save rejects', async () => {
        window.electronAPI.historicalEntriesSave.mockRejectedValue(new Error('boom'));
        await renderOnDate();
        fireEvent.click(within(screen.getByText('Météo').closest('form')).getByRole('button', {name: 'Enregistrer'}));

        await waitFor(() => expect(screen.getByText("L'enregistrement a échoué.")).toBeTruthy());
    });

    it('moves to the next day', async () => {
        await renderOnDate();
        fireEvent.click(screen.getByRole('button', {name: 'Jour suivant'}));

        await waitFor(() => expect(window.electronAPI.historicalEntriesFetch).toHaveBeenCalledWith('1981-05-11'));
    });
});
