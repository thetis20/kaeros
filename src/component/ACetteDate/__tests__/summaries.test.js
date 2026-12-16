import '../../../lib/i18n';
import {render, screen, fireEvent} from '@testing-library/react';
import WeatherSummary from '../WeatherSummary';
import RadioSummary from '../RadioSummary';

describe('WeatherSummary', () => {
    it.each([
        [{tmin: 2, tmax: 7.5, resume: 'Pluie', precipitations: 12.4}, '2 °C / 7.5 °C · 12.4 mm — Pluie'],
        [{tmin: 2, tmax: 7.5, resume: 'Sec', precipitations: 0}, '2 °C / 7.5 °C · 0 mm — Sec'],
        [{tmin: null, tmax: 18, resume: 'Ciel dégagé', precipitations: null}, '— / 18 °C — Ciel dégagé'],
        [null, 'Pas de données météo'],
    ])('renders %j', (meteo, text) => {
        render(<WeatherSummary meteo={meteo}/>);
        expect(screen.getByText(text)).toBeInTheDocument();
    });
});

describe('RadioSummary', () => {
    const radio = {
        actuel: {artiste: 'Jean-Jacques Goldman', titre: 'Je te donne', depuis: '1985-04-20', semaines: 3},
        precedents: [{artiste: 'Daniel Balavoine', titre: "L'Aziza"}, {artiste: 'Indochine', titre: "L'Aventurier"}],
    };
    const goldman = {id: 't1', kind: 'musique', name: 'g', artiste: 'Jean-Jacques Goldman', titre: 'Je te donne'};
    const aziza = {id: 't2', kind: 'musique', name: 'a', artiste: 'Daniel Balavoine', titre: "L'Aziza"};

    it('renders the current number one and the previous ones, without buttons when no track matches', () => {
        render(<RadioSummary radio={radio}/>);

        expect(screen.getByText(/N°1 des ventes/)).toHaveTextContent('N°1 des ventes : Jean-Jacques Goldman — Je te donne · depuis 3 semaines');
        expect(screen.getByText(/Juste avant/)).toHaveTextContent("Juste avant : Daniel Balavoine — L'Aziza, Indochine — L'Aventurier");
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('uses the singular for one week and omits the previous line without precedents', () => {
        render(<RadioSummary radio={{actuel: {...radio.actuel, semaines: 1}, precedents: []}}/>);

        expect(screen.getByText(/N°1 des ventes/)).toHaveTextContent(/depuis 1 semaine$/);
        expect(screen.queryByText(/Juste avant/)).toBeNull();
    });

    it.each([[undefined], [{actuel: null, precedents: []}]])('shows "Aucun classement" for %j', (value) => {
        render(<RadioSummary radio={value}/>);
        expect(screen.getByText('Aucun classement')).toBeInTheDocument();
    });

    it('plays the matching track for the current and previous hits', () => {
        const onPlayTrack = jest.fn();
        render(<RadioSummary radio={radio} tracks={[goldman, aziza]} onPlayTrack={onPlayTrack}/>);

        const buttons = screen.getAllByRole('button', {name: '▶ Écouter'});
        expect(buttons).toHaveLength(2);
        fireEvent.click(buttons[0]);
        fireEvent.click(buttons[1]);

        expect(onPlayTrack.mock.calls).toEqual([[goldman], [aziza]]);
        expect(screen.queryByRole('button', {name: 'Pré-écouter'})).toBeNull();
    });

    it('disables the button while the track is playing', () => {
        render(<RadioSummary radio={radio} tracks={[goldman]} playingIds={['t1']}/>);
        expect(screen.getByRole('button', {name: 'En cours'})).toBeDisabled();
    });

    it('puts the cue button before the live button and does not start the track live', () => {
        const onTogglePreview = jest.fn();
        const onPlayTrack = jest.fn();
        render(<RadioSummary radio={radio} tracks={[goldman]} onTogglePreview={onTogglePreview} onPlayTrack={onPlayTrack}/>);

        const cue = screen.getByRole('button', {name: 'Pré-écouter'});
        const live = screen.getByRole('button', {name: '▶ Écouter'});
        expect(cue.compareDocumentPosition(live) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        fireEvent.click(cue);
        expect(onTogglePreview).toHaveBeenCalledWith(goldman);
        expect(onPlayTrack).not.toHaveBeenCalled();
    });
});
