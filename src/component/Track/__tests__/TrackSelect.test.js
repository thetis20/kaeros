import '../../../lib/i18n';
import {render, screen, fireEvent} from '@testing-library/react';
import TrackSelect from '../TrackSelect';

const TRACKS = [
    {id: 'b', name: 'b.mp3', artiste: 'Zebda', titre: 'Tomber'},
    {id: 'a', name: 'a.mp3', artiste: 'Étienne', titre: 'Été'},
    {id: 'c', name: 'plain.mp3', kind: 'musique'},
    {id: 'd', name: 'bang.mp3', kind: 'bruitage', artiste: 'Zebda', titre: 'Bang'},
];

function setup(props = {}) {
    const onChange = jest.fn();
    render(<TrackSelect id="ts" tracks={TRACKS} value={null} onChange={onChange} {...props}/>);
    const input = screen.queryByPlaceholderText('Rechercher une musique');
    if (input) fireEvent.focus(input);
    return {onChange, input};
}

const options = () => Array.from(document.querySelectorAll('.tag-multiselect-option')).map((o) => o.textContent);

describe('TrackSelect', () => {
    it('lists music sorted by label, with the name as fallback', () => {
        setup();

        expect(options()).toEqual(['plain.mp3', 'Zebda — Tomber', 'Étienne — Été'].sort((x, y) => x.localeCompare(y)));
    });

    it('matches regardless of case and accents on every word', () => {
        const {input} = setup();
        fireEvent.change(input, {target: {value: 'ETIENNE ete'}});
        expect(options()).toEqual(['Étienne — Été']);

        fireEvent.change(input, {target: {value: 'etienne tomber'}});
        expect(options()).toEqual([]);
        expect(screen.getByText('Aucune musique trouvée.')).toBeTruthy();
    });

    it('excludes sound effects', () => {
        const {input} = setup();
        fireEvent.change(input, {target: {value: 'bang'}});

        expect(options()).toEqual([]);
    });

    it('calls onChange with the track and resets the search', () => {
        const {onChange, input} = setup();
        fireEvent.change(input, {target: {value: 'tomb'}});
        fireEvent.mouseDown(screen.getByRole('button', {name: 'Zebda — Tomber'}));

        expect(onChange).toHaveBeenCalledWith(TRACKS[0]);
        expect(input.value).toBe('');
    });

    it('shows the selected track as a removable chip without the input', () => {
        const {onChange} = setup({value: 'b'});

        expect(screen.queryByPlaceholderText('Rechercher une musique')).toBeNull();
        fireEvent.click(screen.getByRole('button', {name: 'Retirer le lien avec Zebda — Tomber'}));
        expect(onChange).toHaveBeenCalledWith(null);
    });

    it('shows the search when the value matches no track', () => {
        setup({value: 'gone'});

        expect(screen.getByPlaceholderText('Rechercher une musique')).toBeTruthy();
    });

    it('prevents Enter from submitting', () => {
        const {input} = setup();

        expect(fireEvent.keyDown(input, {key: 'Enter'})).toBe(false);
    });
});
