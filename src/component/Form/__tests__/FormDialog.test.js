import '../../../lib/i18n';
import {render, screen, fireEvent} from '@testing-library/react';
import FormDialog from '../FormDialog';

describe('FormDialog', () => {
    function setup({dirty = false, children} = {}) {
        const handlers = {onSave: jest.fn(), onClose: jest.fn()};
        render(
            <FormDialog title="Ajouter une musique" dirty={dirty} {...handlers}>
                {children ?? (({requestClose}) => (
                    <form>
                        <input aria-label="Nom"/>
                        <button type="button" onClick={requestClose}>Fermer</button>
                    </form>
                ))}
            </FormDialog>
        );
        return handlers;
    }

    const overlay = () => screen.getByRole('dialog').parentElement;
    const prompt = () => screen.queryByText('Continuer en enregistrant');

    it('renders the title and links it to the dialog with aria-labelledby', () => {
        setup();
        const dialog = screen.getByRole('dialog', {name: 'Ajouter une musique'});
        expect(dialog).toHaveAttribute('aria-labelledby', screen.getByText('Ajouter une musique').id);
    });

    it('focuses the first input on mount', () => {
        setup();
        expect(screen.getByLabelText('Nom')).toHaveFocus();
    });

    it('accepts a plain node as children', () => {
        setup({children: <input aria-label="Simple"/>});
        expect(screen.getByLabelText('Simple')).toHaveFocus();
    });

    it('closes directly on Escape when not dirty', () => {
        const {onClose} = setup();
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(prompt()).not.toBeInTheDocument();
    });

    it('closes directly on overlay click when not dirty', () => {
        const {onClose} = setup();
        fireEvent.click(overlay());
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes directly through requestClose when not dirty', () => {
        const {onClose} = setup();
        fireEvent.click(screen.getByRole('button', {name: 'Fermer'}));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('does not close when clicking inside the dialog box', () => {
        const {onClose} = setup();
        fireEvent.click(screen.getByRole('dialog'));
        fireEvent.click(screen.getByLabelText('Nom'));
        expect(onClose).not.toHaveBeenCalled();
    });

    it.each([
        ['Escape', () => fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'})],
        ['overlay click', () => fireEvent.click(overlay())],
        ['requestClose', () => fireEvent.click(screen.getByRole('button', {name: 'Fermer'}))],
    ])('asks before closing on %s when dirty', (_, trigger) => {
        const {onClose, onSave} = setup({dirty: true});
        trigger();
        expect(prompt()).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();
        expect(onSave).not.toHaveBeenCalled();
    });

    it('calls onSave but not onClose from the prompt save button, and hides the prompt', () => {
        const {onClose, onSave} = setup({dirty: true});
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        fireEvent.click(screen.getByRole('button', {name: 'Continuer en enregistrant'}));
        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onClose).not.toHaveBeenCalled();
        expect(prompt()).not.toBeInTheDocument();
    });

    it('calls onClose from the prompt discard button', () => {
        const {onClose, onSave} = setup({dirty: true});
        fireEvent.click(overlay());
        fireEvent.click(screen.getByRole('button', {name: 'Continuer sans enregistrer'}));
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(onSave).not.toHaveBeenCalled();
    });

    it('keeps the dialog open and hides the prompt on prompt cancel', () => {
        const {onClose, onSave} = setup({dirty: true});
        fireEvent.click(overlay());
        fireEvent.click(screen.getByRole('button', {name: 'Annuler'}));
        expect(prompt()).not.toBeInTheDocument();
        expect(screen.getByRole('dialog', {name: 'Ajouter une musique'})).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();
        expect(onSave).not.toHaveBeenCalled();
    });
});
