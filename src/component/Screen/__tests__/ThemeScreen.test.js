import '../../../lib/i18n';
import {act, render, screen, fireEvent} from '@testing-library/react';
import ThemeScreen from '../ThemeScreen';

const noel = {id: 'th-1', name: 'Noël', imageBackground: '/tmp/noel image.png', dubbingBackground: null, createdAt: 'a', updatedAt: 'a'};

describe('ThemeScreen', () => {
    beforeEach(() => {
        window.electronAPI = {
            themeFetch: jest.fn(),
            themeSave: jest.fn().mockResolvedValue(undefined),
            themeRemove: jest.fn().mockResolvedValue(undefined),
        };
        global.URL.createObjectURL = jest.fn(() => 'blob:preview');
        global.URL.revokeObjectURL = jest.fn();
    });

    function seed(themes) {
        act(() => {
            document.dispatchEvent(new CustomEvent('theme-onchange', {detail: themes}));
        });
    }

    it('shows the empty state then a row per theme without any form', () => {
        render(<ThemeScreen/>);
        expect(screen.getByText('Thèmes')).toBeTruthy();
        expect(screen.getByText('Aucun thème pour le moment.')).toBeTruthy();

        seed([noel]);
        expect(screen.getByText('Noël')).toBeTruthy();
        expect(screen.queryByLabelText('Nom du thème')).toBeNull();
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('edits a theme in a dialog prefilled with its saved background', () => {
        render(<ThemeScreen/>);
        seed([noel]);
        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));

        expect(screen.getByRole('dialog')).toBeTruthy();
        expect(screen.getByLabelText('Nom du thème').value).toBe('Noël');
        expect(screen.getByAltText('Aperçu : Fond des images').getAttribute('src')).toBe('file:///tmp/noel%20image.png');
        expect(screen.queryByAltText('Aperçu : Fond du doublage')).toBeNull();
    });

    it('requires a name when creating a theme and keeps the dialog open', () => {
        render(<ThemeScreen/>);
        fireEvent.click(screen.getByRole('button', {name: 'Nouveau thème'}));
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(screen.getByText('Le nom du thème est requis')).toBeTruthy();
        expect(window.electronAPI.themeSave).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('creates a theme with a picked file previewed through an object URL, then closes', async () => {
        render(<ThemeScreen/>);
        fireEvent.click(screen.getByRole('button', {name: 'Nouveau thème'}));
        fireEvent.change(screen.getByLabelText('Nom du thème'), {target: {value: ' Pâques '}});
        const file = new File(['x'], 'oeuf.png', {type: 'image/png'});
        fireEvent.change(document.querySelector('input[type="file"]'), {target: {files: [file]}});

        expect(screen.getByAltText('Aperçu : Fond des images').getAttribute('src')).toBe('blob:preview');
        await act(async () => { fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'})); });

        const payload = window.electronAPI.themeSave.mock.calls[0][0];
        expect(payload).toEqual(expect.objectContaining({name: 'Pâques', imageBackgroundFile: file, dubbingBackground: null}));
        expect(payload.id).toBeTruthy();
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('sends the existing path when untouched and null when a background is removed', async () => {
        render(<ThemeScreen/>);
        seed([noel]);
        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
        await act(async () => { fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'})); });
        expect(window.electronAPI.themeSave).toHaveBeenLastCalledWith({id: 'th-1', name: 'Noël', imageBackground: '/tmp/noel image.png', dubbingBackground: null});

        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
        fireEvent.click(screen.getByRole('button', {name: 'Retirer'}));
        await act(async () => { fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'})); });
        expect(window.electronAPI.themeSave).toHaveBeenLastCalledWith({id: 'th-1', name: 'Noël', imageBackground: null, dubbingBackground: null});
    });

    it('stays open and shows an error when saving fails', async () => {
        window.electronAPI.themeSave.mockRejectedValue(new Error('boom'));
        render(<ThemeScreen/>);
        seed([noel]);
        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
        await act(async () => { fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'})); });

        expect(screen.getByRole('dialog')).toBeTruthy();
        expect(screen.getByRole('alert')).toBeTruthy();
    });

    it('closes a pristine dialog directly and asks before discarding edits', () => {
        render(<ThemeScreen/>);
        seed([noel]);
        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
        fireEvent.click(screen.getByRole('button', {name: 'Annuler'}));
        expect(screen.queryByRole('dialog')).toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
        fireEvent.change(screen.getByLabelText('Nom du thème'), {target: {value: 'Autre'}});
        fireEvent.click(screen.getByRole('button', {name: 'Annuler'}));
        expect(screen.getAllByRole('dialog').length).toBeGreaterThan(1);
        expect(window.electronAPI.themeSave).not.toHaveBeenCalled();
    });

    it('deletes a theme after confirmation', () => {
        render(<ThemeScreen/>);
        seed([noel]);
        fireEvent.click(screen.getByRole('button', {name: 'Supprimer'}));
        expect(window.electronAPI.themeRemove).not.toHaveBeenCalled();

        fireEvent.click(screen.getAllByRole('button', {name: 'Supprimer'})[1]);
        expect(window.electronAPI.themeRemove).toHaveBeenCalledWith('th-1');
    });

    it('registers a navigation guard that reports unsaved edits and saves them', async () => {
        const guardRef = {current: null};
        render(<ThemeScreen guardRef={guardRef}/>);
        seed([noel]);
        expect(guardRef.current.isDirty()).toBe(false);

        fireEvent.click(screen.getByRole('button', {name: 'Modifier'}));
        expect(guardRef.current.isDirty()).toBe(false);
        fireEvent.change(screen.getByLabelText('Nom du thème'), {target: {value: 'Noël 2026'}});
        expect(guardRef.current.isDirty()).toBe(true);

        let saved;
        await act(async () => { saved = guardRef.current.save(); });
        expect(saved).toBe(true);
        expect(window.electronAPI.themeSave).toHaveBeenCalledWith(expect.objectContaining({name: 'Noël 2026'}));
        expect(guardRef.current.isDirty()).toBe(false);
    });
});
