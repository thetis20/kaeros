import '../../../lib/i18n';
import {render, fireEvent, screen} from '@testing-library/react';
import DurationInput from '../DurationInput';

function input() {
    return screen.getByRole('textbox');
}

describe('DurationInput', () => {
    it('shows the millisecond value as mm:ss.mmm', () => {
        render(<DurationInput name="offset" label="Début" value={65250} onChange={() => {}}/>);
        expect(input().value).toBe('01:05.250');
        expect(input().name).toBe('offset');
    });

    it('is labelled', () => {
        render(<DurationInput name="offset" label="Début" value={0} onChange={() => {}}/>);
        expect(screen.getByLabelText('Début').value).toBe('00:00.000');
    });

    it('emits the total in milliseconds while typing', () => {
        const onChange = jest.fn();
        render(<DurationInput name="offset" label="Début" value={0} onChange={onChange}/>);
        fireEvent.change(input(), {target: {value: '20:36.378'}});
        expect(onChange).toHaveBeenLastCalledWith(1236378);
    });

    it('emits an empty string when cleared', () => {
        const onChange = jest.fn();
        render(<DurationInput name="offset" label="Fin" value={3000} onChange={onChange}/>);
        fireEvent.change(input(), {target: {value: ''}});
        expect(onChange).toHaveBeenLastCalledWith('');
    });

    it('does not emit invalid text and marks it invalid', () => {
        const onChange = jest.fn();
        render(<DurationInput name="offset" label="Fin" value={3000} onChange={onChange}/>);
        fireEvent.change(input(), {target: {value: 'abc'}});
        expect(onChange).not.toHaveBeenCalled();
        expect(input().className).toContain('is-invalid');
    });

    it('reformats on blur from the current value', () => {
        const {rerender} = render(<DurationInput name="offset" label="Fin" value={0} onChange={() => {}}/>);
        fireEvent.change(input(), {target: {value: '1:5'}});
        rerender(<DurationInput name="offset" label="Fin" value={65000} onChange={() => {}}/>);
        expect(input().value).toBe('1:5');
        fireEvent.blur(input());
        expect(input().value).toBe('01:05.000');
    });

    it('reverts invalid text on blur', () => {
        render(<DurationInput name="offset" label="Fin" value={3000} onChange={() => {}}/>);
        fireEvent.change(input(), {target: {value: 'abc'}});
        fireEvent.blur(input());
        expect(input().value).toBe('00:03.000');
    });

    it('can be disabled', () => {
        render(<DurationInput name="offset" label="Fin" value={0} disabled onChange={() => {}}/>);
        expect(input().disabled).toBe(true);
    });

    it('follows a value changed from outside', () => {
        const {rerender} = render(<DurationInput name="offset" label="Fin" value="" onChange={() => {}}/>);
        rerender(<DurationInput name="offset" label="Fin" value={12345} onChange={() => {}}/>);
        expect(input().value).toBe('00:12.345');
    });
});
