import '../../../lib/i18n';
import {render, screen, fireEvent} from '@testing-library/react';
import CueOutputBar from '../CueOutputBar';

const outputs = [{deviceId: 'a', label: 'Écouteurs USB'}, {deviceId: 'b', label: "Casque & Co"}];

describe('CueOutputBar', () => {
    it('renders nothing without outputs nor error', () => {
        const {container} = render(<CueOutputBar outputs={[]} onSelect={() => {}}/>);
        expect(container).toBeEmptyDOMElement();
    });

    it('shows only the alert when there is an error and no output', () => {
        render(<CueOutputBar outputs={[]} error onSelect={() => {}}/>);
        expect(screen.getByRole('alert')).toHaveTextContent("Pré-écoute impossible sur cette sortie. Rien n'a été envoyé au public.");
        expect(screen.queryByRole('combobox')).toBeNull();
    });

    it('lists outputs in a labelled select and reports the choice', () => {
        const onSelect = jest.fn();
        render(<CueOutputBar outputs={outputs} selectedId="a" onSelect={onSelect}/>);
        const select = screen.getByLabelText('Pré-écoute');
        expect(select).toHaveValue('a');
        fireEvent.change(select, {target: {value: 'b'}});
        expect(onSelect).toHaveBeenCalledWith('b');
    });

    it('selects a disabled placeholder when no output is chosen', () => {
        render(<CueOutputBar outputs={outputs} selectedId={null} onSelect={() => {}}/>);
        const placeholder = screen.getByRole('option', {name: 'Choisir une sortie…'});
        expect(placeholder).toBeDisabled();
        expect(placeholder.selected).toBe(true);
    });

    it('shows the live output without escaping its label, only when known', () => {
        const {rerender} = render(<CueOutputBar outputs={outputs} selectedId="a" defaultLabel="Enceintes & Cie" onSelect={() => {}}/>);
        expect(screen.getByText('Live : Enceintes & Cie')).toBeInTheDocument();
        rerender(<CueOutputBar outputs={outputs} selectedId="a" defaultLabel={null} onSelect={() => {}}/>);
        expect(screen.queryByText(/Live :/)).toBeNull();
    });

    it('shows the alert next to the select', () => {
        render(<CueOutputBar outputs={outputs} selectedId="a" error onSelect={() => {}}/>);
        expect(screen.getByRole('combobox')).toBeInTheDocument();
        expect(screen.getByRole('alert')).toBeInTheDocument();
    });
});
