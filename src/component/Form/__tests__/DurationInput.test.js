import '../../../lib/i18n';
import {render, fireEvent, screen} from '@testing-library/react';
import DurationInput from '../DurationInput';

function part(name, key) {
    return document.querySelector(`input[name="${name}.${key}"]`);
}

describe('DurationInput', () => {
    it('splits the millisecond value into minutes, seconds and milliseconds', () => {
        render(<DurationInput name="offset" label="Début" value={65250} onChange={() => {}}/>);
        expect(part('offset', 'min').value).toBe('1');
        expect(part('offset', 'sec').value).toBe('5');
        expect(part('offset', 'ms').value).toBe('250');
    });

    it('exposes a labelled group', () => {
        render(<DurationInput name="offset" label="Début" value={0} onChange={() => {}}/>);
        expect(screen.getByRole('group', {name: 'Début'})).toBeTruthy();
    });

    it('emits the total in milliseconds when a part changes', () => {
        const onChange = jest.fn();
        render(<DurationInput name="offset" label="Début" value={65000} onChange={onChange}/>);
        fireEvent.change(part('offset', 'ms'), {target: {value: '250'}});
        expect(onChange).toHaveBeenCalledWith(65250);
    });

    it('emits an empty string when every part is cleared', () => {
        const onChange = jest.fn();
        render(<DurationInput name="offset" label="Fin" value="" onChange={onChange}/>);
        fireEvent.change(part('offset', 'sec'), {target: {value: '3'}});
        fireEvent.change(part('offset', 'sec'), {target: {value: ''}});
        expect(onChange).toHaveBeenLastCalledWith('');
    });

    it('follows a value changed from outside', () => {
        const {rerender} = render(<DurationInput name="offset" label="Fin" value="" onChange={() => {}}/>);
        rerender(<DurationInput name="offset" label="Fin" value={12345} onChange={() => {}}/>);
        expect(part('offset', 'sec').value).toBe('12');
        expect(part('offset', 'ms').value).toBe('345');
    });
});
