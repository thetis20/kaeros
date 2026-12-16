import '../../../lib/i18n';
import {render, screen, fireEvent} from '@testing-library/react';
import moment from 'moment';
import RegieCetaitIci from '../RegieCetaitIci';

const data = {
    date: '1981-05-10',
    meteo: {tmin: 7.5, tmax: 18, resume: 'Ciel dégagé'},
    jours: [
        {date: '1981-05-10', offset: 0, evenements: [{score: 9, texte: 'Élection présidentielle'}]},
        {date: '1981-05-09', offset: 1, evenements: []},
        {date: '1981-05-08', offset: 2, evenements: [{score: 3, texte: 'Un autre fait'}]},
    ],
};

function setup(props = {}) {
    const onDateChange = jest.fn();
    render(<RegieCetaitIci date="1981-05-10" onDateChange={onDateChange} data={data} loading={false} error={null} {...props}/>);
    return onDateChange;
}

describe('RegieCetaitIci', () => {
    it('renders weather and grouped events with formatted dates', () => {
        setup();

        expect(screen.getByText(/7.5 °C \/ 18 °C — Ciel dégagé/)).toBeInTheDocument();
        expect(screen.getByText(/Ce jour-là — dimanche 10 mai 1981/)).toBeInTheDocument();
        expect(screen.getByText(/La veille — samedi 9 mai 1981/)).toBeInTheDocument();
        expect(screen.getByText(/J-2 — vendredi 8 mai 1981/)).toBeInTheDocument();
        expect(screen.getByText('Élection présidentielle')).toBeInTheDocument();
        expect(screen.getByText('Aucun événement')).toBeInTheDocument();
    });

    it('shows the precipitations when known, including a dry day', () => {
        setup({data: {...data, meteo: {tmin: 2, tmax: 7.5, resume: 'Pluie', precipitations: 12.4}}});
        expect(screen.getByText('2 °C / 7.5 °C · 12.4 mm — Pluie')).toBeInTheDocument();
    });

    it('shows a dry day as 0 mm', () => {
        setup({data: {...data, meteo: {tmin: 2, tmax: 7.5, resume: 'Sec', precipitations: 0}}});
        expect(screen.getByText('2 °C / 7.5 °C · 0 mm — Sec')).toBeInTheDocument();
    });

    it('shows the empty weather state', () => {
        setup({data: {...data, meteo: null}});

        expect(screen.getByText('Pas de données météo')).toBeInTheDocument();
    });

    it('shows loading and error states', () => {
        const {unmount} = render(<RegieCetaitIci date="1981-05-10" onDateChange={jest.fn()} data={null} loading error={null}/>);
        expect(screen.getByText('Chargement…')).toBeInTheDocument();
        unmount();
        render(<RegieCetaitIci date="1981-05-10" onDateChange={jest.fn()} data={null} loading={false} error={new Error('x')}/>);
        expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    it('calls onDateChange when the date changes', () => {
        const onDateChange = setup();
        fireEvent.change(screen.getByLabelText('Date'), {target: {value: '1990-01-02'}});

        expect(onDateChange).toHaveBeenCalledWith('1990-01-02');
    });

    it('bounds the date input', () => {
        setup();
        const input = screen.getByLabelText('Date');

        expect(input).toHaveAttribute('min', '1965-01-01');
        expect(input).toHaveAttribute('max', moment().format('YYYY-MM-DD'));
    });

    it('shows the not-imported hint instead of weather and events, keeping the date input', () => {
        setup({status: {imported: false, manifest: null}});

        expect(screen.getByText(/Aucune donnée importée — Réglages › Importer les données/)).toBeInTheDocument();
        expect(screen.queryByText(/Ciel dégagé/)).toBeNull();
        expect(screen.queryByText('Élection présidentielle')).toBeNull();
        expect(screen.getByLabelText('Date')).toBeInTheDocument();
    });

    it('shows the coverage line when data is imported', () => {
        setup({status: {imported: true, manifest: {
            meteo: {debut: '1965-01-01', fin: '2024-12-31'},
            evenements: {debut: '1900-01-01', fin: '2023-12-31'},
        }}});

        expect(screen.getByText('Météo 1965–2024 · Événements 1900–2023')).toBeInTheDocument();
        expect(screen.getByText(/Ciel dégagé/)).toBeInTheDocument();
    });

    describe('cinema', () => {
        const manifest = {
            meteo: {debut: '1965-01-01', fin: '2024-12-31'},
            evenements: {debut: '1900-01-01', fin: '2023-12-31'},
            films: {debut: '1980-01-01', fin: '2024-12-31', jours: 10, films: 20},
        };
        const cinema = [
            {date: '1981-05-06', titre: 'Les Uns et les Autres', realisateurs: 'Claude Lelouch', score: 9},
            {date: '1981-05-08', titre: 'Sans réalisateur', realisateurs: '', score: 5},
        ];

        it('renders films with director and release date', () => {
            setup({data: {...data, cinema}, status: {imported: true, manifest}});

            expect(screen.getByText('Au cinéma cette semaine')).toBeInTheDocument();
            const first = screen.getByText('Les Uns et les Autres').closest('.step-name');
            expect(first).toHaveTextContent('Les Uns et les Autres — Claude Lelouch · sorti le mercredi 6 mai');
        });

        it('omits the dash when the director is empty', () => {
            setup({data: {...data, cinema}, status: {imported: true, manifest}});

            const row = screen.getByText('Sans réalisateur').closest('.step-name');
            expect(row).toHaveTextContent('Sans réalisateur · sorti le vendredi 8 mai');
            expect(row).not.toHaveTextContent('—');
        });

        it('shows the empty message', () => {
            setup({data: {...data, cinema: []}, status: {imported: true, manifest}});

            expect(screen.getByText('Aucune grosse sortie')).toBeInTheDocument();
        });

        it('treats missing cinema data as empty', () => {
            setup({status: {imported: true, manifest}});

            expect(screen.getByText('Aucune grosse sortie')).toBeInTheDocument();
        });

        it('hides the section without manifest.films', () => {
            const {films, ...withoutFilms} = manifest;
            setup({data: {...data, cinema}, status: {imported: true, manifest: withoutFilms}});

            expect(screen.queryByText('Au cinéma cette semaine')).toBeNull();
            expect(screen.queryByText('Les Uns et les Autres')).toBeNull();
        });

        it('appends films to the coverage line', () => {
            setup({status: {imported: true, manifest}});

            expect(screen.getByText('Météo 1965–2024 · Événements 1900–2023 · Films 1980–2024')).toBeInTheDocument();
        });
    });

    describe('radio', () => {
        const manifest = {
            meteo: {debut: '1965-01-01', fin: '2024-12-31'},
            evenements: {debut: '1900-01-01', fin: '2023-12-31'},
            musique: {debut: '1984-01-01', fin: '2024-12-31', semaines: 100},
        };
        const radio = {
            actuel: {artiste: 'Jean-Jacques Goldman', titre: 'Je te donne', depuis: '1985-04-20', semaines: 3},
            precedents: [{artiste: 'Daniel Balavoine', titre: "L'Aziza"}, {artiste: 'Indochine', titre: "L'Aventurier"}],
        };

        it('renders the current number one and the previous ones', () => {
            setup({data: {...data, radio}, status: {imported: true, manifest}});

            expect(screen.getByText('À la radio')).toBeInTheDocument();
            expect(screen.getByText('Je te donne').tagName).toBe('EM');
            expect(screen.getByText(/N°1 des ventes/)).toHaveTextContent('N°1 des ventes : Jean-Jacques Goldman — Je te donne · depuis 3 semaines');
            expect(screen.getByText(/Juste avant/)).toHaveTextContent("Juste avant : Daniel Balavoine — L'Aziza, Indochine — L'Aventurier");
        });

        it('uses the singular for one week', () => {
            setup({data: {...data, radio: {...radio, actuel: {...radio.actuel, semaines: 1}}}, status: {imported: true, manifest}});

            expect(screen.getByText(/N°1 des ventes/)).toHaveTextContent(/depuis 1 semaine$/);
        });

        it('omits the previous line without precedents', () => {
            setup({data: {...data, radio: {...radio, precedents: []}}, status: {imported: true, manifest}});

            expect(screen.getByText(/N°1 des ventes/)).toBeInTheDocument();
            expect(screen.queryByText(/Juste avant/)).toBeNull();
        });

        it('shows "Aucun classement" when there is no current number one', () => {
            setup({data: {...data, radio: {actuel: null, precedents: []}}, status: {imported: true, manifest}});

            expect(screen.getByText('Aucun classement')).toBeInTheDocument();
        });

        it('treats missing radio data as empty', () => {
            setup({status: {imported: true, manifest}});

            expect(screen.getByText('Aucun classement')).toBeInTheDocument();
        });

        it('hides the section without manifest.musique', () => {
            const {musique, ...withoutMusique} = manifest;
            setup({data: {...data, radio}, status: {imported: true, manifest: withoutMusique}});

            expect(screen.queryByText('À la radio')).toBeNull();
            expect(screen.queryByText('Je te donne')).toBeNull();
        });

        it('appends tubes to the coverage line', () => {
            setup({status: {imported: true, manifest}});

            expect(screen.getByText('Météo 1965–2024 · Événements 1900–2023 · Tubes 1984–2024')).toBeInTheDocument();
        });
    });
});


describe('RegieCetaitIci listen buttons', () => {
    const status = {imported: true, manifest: {
        meteo: {debut: '1965-01-01', fin: '2024-12-31'},
        evenements: {debut: '1900-01-01', fin: '2023-12-31'},
        musique: {debut: '1984-01-01', fin: '2024-12-31', semaines: 100},
    }};
    const radio = {
        actuel: {artiste: 'Jean-Jacques Goldman', titre: 'Je te donne', depuis: '1985-04-20', semaines: 3},
        precedents: [{artiste: 'Daniel Balavoine', titre: "L'Aziza"}, {artiste: 'Indochine', titre: "L'Aventurier"}],
    };
    const goldman = {id: 't1', kind: 'musique', name: 'g', artiste: 'Jean-Jacques Goldman', titre: 'Je te donne'};
    const aziza = {id: 't2', kind: 'musique', name: 'a', artiste: 'Daniel Balavoine', titre: "L'Aziza"};

    function setup(props = {}) {
        render(<RegieCetaitIci date="1985-04-20" onDateChange={jest.fn()} data={{...data, radio}} loading={false} error={null} status={status} {...props}/>);
    }

    it('shows no button when no track matches', () => {
        setup({tracks: []});
        expect(screen.queryByRole('button', {name: '▶ Écouter'})).toBeNull();
    });

    it('shows a button for the current number one and for a previous hit, and plays the matching track', () => {
        const onPlayTrack = jest.fn();
        setup({tracks: [goldman, aziza], onPlayTrack});

        const buttons = screen.getAllByRole('button', {name: '▶ Écouter'});
        expect(buttons).toHaveLength(2);

        fireEvent.click(buttons[0]);
        expect(onPlayTrack).toHaveBeenCalledWith(goldman);
        fireEvent.click(buttons[1]);
        expect(onPlayTrack).toHaveBeenCalledWith(aziza);
    });

    it('disables the button with "En cours" while the track is playing', () => {
        setup({tracks: [goldman], playingIds: ['t1'], onPlayTrack: jest.fn()});
        expect(screen.getByRole('button', {name: 'En cours'})).toBeDisabled();
    });

    it('puts the cue button before the live button, only for matching tracks', () => {
        const onTogglePreview = jest.fn();
        const onPlayTrack = jest.fn();
        setup({tracks: [goldman], onTogglePreview, onPlayTrack});

        const cue = screen.getByRole('button', {name: 'Pré-écouter'});
        const live = screen.getByRole('button', {name: '▶ Écouter'});
        expect(cue.compareDocumentPosition(live) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getAllByRole('button', {name: 'Pré-écouter'})).toHaveLength(1);

        fireEvent.click(cue);
        expect(onTogglePreview).toHaveBeenCalledWith(goldman);
        expect(onPlayTrack).not.toHaveBeenCalled();
    });

    it('shows no cue button without onTogglePreview', () => {
        setup({tracks: [goldman]});
        expect(screen.queryByRole('button', {name: 'Pré-écouter'})).toBeNull();
    });
});
