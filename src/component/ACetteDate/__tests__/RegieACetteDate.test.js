import '../../../lib/i18n';
import {render, screen, fireEvent, within} from '@testing-library/react';
import moment from 'moment';
import RegieACetteDate from '../RegieACetteDate';

const day = {
    date: '2024-07-01',
    meteo: {tmin: 14, tmax: 25, resume: 'Ensoleillé'},
    radio: {actuel: {artiste: 'Artiste', titre: 'Titre', semaines: 2}, precedents: []},
};
const status = {imported: true, manifest: {musique: {debut: '1965-01-01', fin: '2024-01-01'}}};

function event(overrides) {
    return {
        id: 'e', titre: 'Événement', description: '', debut: '2024-07-01', heureDebut: null, fin: null, heureFin: null,
        afficherDu: '2024-07-01', afficherAu: '2024-07-01', tags: [], score: 0, jours: 0, ...overrides,
    };
}

const events = {
    data: {
        date: '2024-07-01',
        enCours: [event({id: 'a', titre: 'Fête de la musique', tags: ['Musique'], jours: 0})],
        bientot: [event({id: 'b', titre: 'JO de Paris', description: 'Cérémonie', debut: '2024-07-26', heureDebut: '20:00', fin: '2024-08-11', heureFin: null, tags: ['Sport', 'Politique'], jours: 25})],
        avant: [event({id: 'c', titre: 'Élections', debut: '2023-06-29', tags: ['Politique'], jours: 1})],
    },
    loading: false,
    error: null,
};

function setup(props = {}) {
    const onDateChange = jest.fn();
    render(<RegieACetteDate date="2024-07-01" onDateChange={onDateChange} data={day} loading={false} error={null} events={events} status={status} {...props}/>);
    return onDateChange;
}

describe('RegieACetteDate', () => {
    it('shows the capitalised long date, the saint, weather and radio', () => {
        setup({date: '1991-12-01'});

        expect(screen.getByText('Dimanche 1 décembre 1991')).toBeInTheDocument();
        expect(screen.getByText('Sainte Florence')).toBeInTheDocument();
        expect(screen.getByText(/14 °C \/ 25 °C — Ensoleillé/)).toBeInTheDocument();
        expect(screen.getByText(/Artiste — /)).toBeInTheDocument();
    });

    it('calls onDateChange from the date input', () => {
        const onDateChange = setup();
        fireEvent.change(screen.getByLabelText('Date'), {target: {value: '1991-12-01'}});
        expect(onDateChange).toHaveBeenCalledWith('1991-12-01');
    });

    it('lists the three groups with periods, times, distance and tags', () => {
        setup();

        expect(screen.getByText('En ce moment')).toBeInTheDocument();
        expect(screen.getByText('Bientôt')).toBeInTheDocument();
        expect(screen.getByText('Juste avant')).toBeInTheDocument();
        expect(screen.getByText(/JO de Paris/).parentElement).toHaveTextContent('JO de Paris — Cérémonie · du 26 juillet 20h00 au 11 août · dans 25 jours');
        expect(screen.getByText('Élections').parentElement).toHaveTextContent('le 29 juin 2023 · hier');
        expect(screen.getByText('Fête de la musique').parentElement).toHaveTextContent(/^Fête de la musique$/);
    });

    it('filters by a single tag, only offering the tags present, and falls back to Tous when it disappears', () => {
        const {rerender} = render(<RegieACetteDate date="2024-07-01" onDateChange={() => {}} data={day} loading={false} error={null} events={events} status={status}/>);
        const filter = screen.getByRole('group', {name: 'Filtrer par tag'});

        expect(within(filter).queryByRole('button', {name: 'Cinéma'})).toBeNull();
        fireEvent.click(within(filter).getByRole('button', {name: 'Sport'}));
        expect(screen.getByText(/JO de Paris/)).toBeInTheDocument();
        expect(screen.queryByText('Élections')).toBeNull();
        expect(screen.queryByText('Bientôt')).toBeInTheDocument();
        expect(screen.queryByText('Juste avant')).toBeNull();

        rerender(<RegieACetteDate date="2024-07-02" onDateChange={() => {}} data={day} loading={false} error={null} status={status}
            events={{...events, data: {...events.data, bientot: []}}}/>);
        expect(screen.getByText('Élections')).toBeInTheDocument();
        expect(within(screen.getByRole('group', {name: 'Filtrer par tag'})).getByRole('button', {name: 'Tous'})).toHaveClass('is-active');
    });

    it('shows noEvents when there is nothing', () => {
        setup({events: {data: {enCours: [], bientot: [], avant: []}, loading: false, error: null}});
        expect(screen.getByText('Aucun événement à cette date')).toBeInTheDocument();
        expect(screen.queryByText('En ce moment')).toBeNull();
    });

    it('keeps weather and radio when events fail to load', () => {
        setup({events: {data: null, loading: false, error: new Error('x')}});
        expect(screen.getByText('Impossible de charger les événements de cette date')).toBeInTheDocument();
        expect(screen.getByText(/14 °C \/ 25 °C/)).toBeInTheDocument();
        expect(screen.getByText(/Artiste — /)).toBeInTheDocument();
    });

    it('keeps events when the historical data is not imported', () => {
        setup({status: {imported: false}, data: null});
        expect(screen.getByText(/JO de Paris/)).toBeInTheDocument();
        expect(screen.queryByText(/14 °C/)).toBeNull();
    });

    it('bounds the date input and shows the weather and radio loading and error states', () => {
        const props = {date: '2024-07-01', onDateChange: () => {}, data: null, events: null, status};
        const {rerender} = render(<RegieACetteDate {...props} loading error={null}/>);
        expect(screen.getByLabelText('Date')).toHaveAttribute('min', '1965-01-01');
        expect(screen.getByLabelText('Date')).toHaveAttribute('max', moment().format('YYYY-MM-DD'));
        expect(screen.getByText('Chargement…')).toBeInTheDocument();

        rerender(<RegieACetteDate {...props} loading={false} error={new Error('x')}/>);
        expect(screen.getByRole('alert')).toHaveTextContent('Impossible de charger les données de ce jour');
    });

    it('does not show the radio without imported music', () => {
        setup({status: {imported: true, manifest: {}}});
        expect(screen.getByText(/14 °C/)).toBeInTheDocument();
        expect(screen.queryByText(/Artiste — /)).toBeNull();
    });

    it.each(['', '3000-01-01', '1900-01-01', '0019-08-10'])('does not crash or show Invalid date for %p', (date) => {
        setup({date, data: null, events: null});
        expect(screen.queryByText(/Invalid date/)).toBeNull();
        expect(screen.getByLabelText('Date')).toBeInTheDocument();
    });
});
