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
});
