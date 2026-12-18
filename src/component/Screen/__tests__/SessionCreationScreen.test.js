import '../../../lib/i18n';
import {act, render, screen, fireEvent} from '@testing-library/react';
import SessionCreationScreen from '../SessionCreationScreen';
import {checkLocalSteps} from '../../../lib/mediaCheck';

jest.mock('../../../lib/mediaCheck', () => ({
    ...jest.requireActual('../../../lib/mediaCheck'),
    checkLocalSteps: jest.fn(),
}));

describe('SessionCreationScreen - new session, local step list', () => {
    beforeEach(() => {
        window.electronAPI = {
            workflowFetch: jest.fn(),
            themeFetch: jest.fn(),
            stepFetch: jest.fn(),
            workflowSave: jest.fn(),
            stepSave: jest.fn(),
            stepRemove: jest.fn(),
        };
        checkLocalSteps.mockReset().mockResolvedValue([]);
    });

    it('starts empty and lets the user type a name', () => {
        render(<SessionCreationScreen workflowId={null} onDone={() => {}}/>);
        const nameInput = screen.getByLabelText('Nom de la session');
        fireEvent.change(nameInput, {target: {value: 'Remise des diplômes'}});
        expect(nameInput.value).toBe('Remise des diplômes');
    });

    it('adds a step of each type to the end of the list', () => {
        render(<SessionCreationScreen workflowId={null} onDone={() => {}}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Image'}));
        fireEvent.click(screen.getByRole('button', {name: 'Vidéo de doublage'}));
        fireEvent.click(screen.getByRole('button', {name: 'Vidéo'}));

        expect(screen.getByText('Nouvelle image')).toBeTruthy();
        expect(screen.getByText('Nouveau doublage')).toBeTruthy();
        expect(screen.getByText('Nouvelle vidéo')).toBeTruthy();
    });

    it('adds a video step with loop defaulting to false', () => {
        render(<SessionCreationScreen workflowId={null} onDone={() => {}}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Vidéo'}));
        fireEvent.click(screen.getByRole('button', {name: "Modifier l'étape"}));

        expect(screen.getByLabelText('Lecture en boucle').checked).toBe(false);
    });

    it('moves a step up and down with the chevron buttons', () => {
        render(<SessionCreationScreen workflowId={null} onDone={() => {}}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Image'}));
        fireEvent.click(screen.getByRole('button', {name: 'Time'}));

        const order = () => screen.getAllByText(/^(Nouvelle image|Nouveau time)$/).map(el => el.textContent);
        expect(order()).toEqual(['Nouvelle image', 'Nouveau time']);

        fireEvent.click(screen.getAllByRole('button', {name: 'Descendre'})[0]);
        expect(order()).toEqual(['Nouveau time', 'Nouvelle image']);

        fireEvent.click(screen.getAllByRole('button', {name: 'Monter'})[1]);
        expect(order()).toEqual(['Nouvelle image', 'Nouveau time']);
    });

    it('deletes a step from the list', () => {
        render(<SessionCreationScreen workflowId={null} onDone={() => {}}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Image'}));
        expect(screen.getByText('Nouvelle image')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: "Supprimer l'étape"}));
        expect(screen.queryByText('Nouvelle image')).toBeNull();
    });

    it('toggles the inline editor open and closed, rendering the matching variant fieldset', () => {
        render(<SessionCreationScreen workflowId={null} onDone={() => {}}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Time'}));
        expect(screen.queryByLabelText("Nombre d'impros")).toBeNull();

        fireEvent.click(screen.getByRole('button', {name: "Modifier l'étape"}));
        expect(screen.getByLabelText("Nombre d'impros")).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: "Modifier l'étape"}));
        expect(screen.queryByLabelText("Nombre d'impros")).toBeNull();
    });

    it('lets the user rename a step from the inline editor', () => {
        render(<SessionCreationScreen workflowId={null} onDone={() => {}}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Image'}));
        fireEvent.click(screen.getByRole('button', {name: "Modifier l'étape"}));

        fireEvent.change(screen.getByLabelText('Nom'), {target: {value: 'Logo établissement'}});
        expect(screen.getByText('Logo établissement')).toBeTruthy();
    });
});

describe('SessionCreationScreen - editing an existing workflow', () => {
    beforeEach(() => {
        window.electronAPI = {
            workflowFetch: jest.fn(),
            themeFetch: jest.fn(),
            stepFetch: jest.fn(),
            workflowSave: jest.fn(),
            stepSave: jest.fn(),
            stepRemove: jest.fn(),
        };
        checkLocalSteps.mockReset().mockResolvedValue([]);
    });

    function seedWorkflows(workflows) {
        act(() => {
            document.dispatchEvent(new CustomEvent('workflow-onchange', {detail: workflows}));
        });
    }

    function seedSteps(steps) {
        act(() => {
            document.dispatchEvent(new CustomEvent('step-onchange', {detail: steps}));
        });
    }

    it('loads the workflow name and its steps for editing', () => {
        render(<SessionCreationScreen workflowId="wf-1" onDone={() => {}}/>);
        seedWorkflows([{id: 'wf-1', name: 'Remise des diplômes', color: '#378ADD', createdAt: '2026-01-01'}]);
        seedSteps([
            {id: 'step-1', type: 'image', name: 'Logo établissement', src: '/tmp/logo.png', createdAt: '2026-01-01'},
            {id: 'step-2', type: 'battle-royal', name: 'Quiz final', players: ['Alex', 'Sam'], createdAt: '2026-01-01'},
        ]);

        expect(screen.getByLabelText('Nom de la session').value).toBe('Remise des diplômes');
        expect(screen.getByText('Logo établissement')).toBeTruthy();
        expect(screen.getByText('Quiz final')).toBeTruthy();
    });

    it('joins a persisted array of players into a semicolon-separated string for editing', () => {
        render(<SessionCreationScreen workflowId="wf-1" onDone={() => {}}/>);
        seedWorkflows([{id: 'wf-1', name: 'Remise des diplômes', color: '#378ADD', createdAt: '2026-01-01'}]);
        seedSteps([{id: 'step-2', type: 'battle-royal', name: 'Quiz final', players: ['Alex', 'Sam'], createdAt: '2026-01-01'}]);

        fireEvent.click(screen.getByRole('button', {name: "Modifier l'étape"}));
        expect(screen.getByLabelText('Joueurs').value).toBe('Alex; Sam');
    });
});

describe('SessionCreationScreen - saving', () => {
    beforeEach(() => {
        window.electronAPI = {
            workflowFetch: jest.fn(),
            themeFetch: jest.fn(),
            stepFetch: jest.fn(),
            workflowSave: jest.fn(),
            stepSave: jest.fn(),
            stepRemove: jest.fn(),
        };
        checkLocalSteps.mockReset().mockResolvedValue([]);
    });

    function seedThemes(themes) {
        act(() => {
            document.dispatchEvent(new CustomEvent('theme-onchange', {detail: themes}));
        });
    }

    it('saves a new session with the chosen theme', () => {
        render(<SessionCreationScreen workflowId={null} onDone={jest.fn()}/>);
        seedThemes([{id: 'th-1', name: 'Noël'}]);
        fireEvent.change(screen.getByLabelText('Nom de la session'), {target: {value: 'Remise des diplômes'}});
        fireEvent.change(screen.getByLabelText('Thème'), {target: {value: 'th-1'}});

        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.workflowSave).toHaveBeenCalledWith(expect.objectContaining({themeId: 'th-1'}));
    });

    it('saves a new session without theme as themeId null', () => {
        render(<SessionCreationScreen workflowId={null} onDone={jest.fn()}/>);
        fireEvent.change(screen.getByLabelText('Nom de la session'), {target: {value: 'Remise des diplômes'}});

        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.workflowSave).toHaveBeenCalledWith(expect.objectContaining({themeId: null}));
    });

    it('keeps the theme of an existing session on save and lets it be cleared', () => {
        render(<SessionCreationScreen workflowId="wf-1" onDone={jest.fn()}/>);
        seedThemes([{id: 'th-1', name: 'Noël'}]);
        act(() => {
            document.dispatchEvent(new CustomEvent('workflow-onchange', {detail: [{id: 'wf-1', name: 'Remise', color: '#378ADD', themeId: 'th-1', createdAt: '2026-01-01'}]}));
        });
        expect(screen.getByLabelText('Thème').value).toBe('th-1');

        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));
        expect(window.electronAPI.workflowSave).toHaveBeenLastCalledWith(expect.objectContaining({id: 'wf-1', themeId: 'th-1'}));

        fireEvent.change(screen.getByLabelText('Thème'), {target: {value: ''}});
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));
        expect(window.electronAPI.workflowSave).toHaveBeenLastCalledWith(expect.objectContaining({themeId: null}));
    });

    it('blocks save and shows a validation error when a step is invalid', () => {
        render(<SessionCreationScreen workflowId={null} onDone={jest.fn()}/>);
        fireEvent.change(screen.getByLabelText('Nom de la session'), {target: {value: 'Remise des diplômes'}});
        fireEvent.click(screen.getByRole('button', {name: 'Image'}));

        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));
        expect(window.electronAPI.workflowSave).not.toHaveBeenCalled();

        // the invalid step auto-opens on a blocked save, so its error is visible without an extra click
        expect(screen.getByText('Un fichier est obligatoire.')).toBeTruthy();
    });

    it('blocks save and shows a validation error when the session name is empty', () => {
        render(<SessionCreationScreen workflowId={null} onDone={jest.fn()}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Time'}));

        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.workflowSave).not.toHaveBeenCalled();
        expect(window.electronAPI.stepRemove).not.toHaveBeenCalled();
        expect(window.electronAPI.stepSave).not.toHaveBeenCalled();
        expect(screen.getByText('Le nom est obligatoire.')).toBeTruthy();
    });

    it('auto-opens a closed invalid step and shows its error when save is blocked', () => {
        render(<SessionCreationScreen workflowId={null} onDone={jest.fn()}/>);
        fireEvent.change(screen.getByLabelText('Nom de la session'), {target: {value: 'Remise des diplômes'}});
        fireEvent.click(screen.getByRole('button', {name: 'Image'}));

        expect(screen.queryByText('Un fichier est obligatoire.')).toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.workflowSave).not.toHaveBeenCalled();
        expect(screen.getByText('Un fichier est obligatoire.')).toBeTruthy();
    });

    it('saves a brand-new session: creates the workflow (no createdAt) then each step in order, and calls onDone', () => {
        const onDone = jest.fn();
        render(<SessionCreationScreen workflowId={null} onDone={onDone}/>);
        fireEvent.change(screen.getByLabelText('Nom de la session'), {target: {value: 'Remise des diplômes'}});
        fireEvent.click(screen.getByRole('button', {name: 'Time'}));

        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.workflowSave).toHaveBeenCalledWith(expect.objectContaining({name: 'Remise des diplômes'}));
        expect(window.electronAPI.workflowSave.mock.calls[0][0].createdAt).toBeUndefined();
        expect(window.electronAPI.workflowSave.mock.calls[0][0]).not.toHaveProperty('color');
        expect(window.electronAPI.stepRemove).not.toHaveBeenCalled();

        const savedWorkflowId = window.electronAPI.workflowSave.mock.calls[0][0].id;
        expect(window.electronAPI.stepSave).toHaveBeenCalledWith(expect.objectContaining({
            workflowId: savedWorkflowId,
            value: expect.objectContaining({type: 'time', name: 'Nouveau time', impro: '1', minutes: '2'}),
            afterIndex: undefined,
        }));
        expect(window.electronAPI.stepSave.mock.calls[0][0].value.createdAt).toBeUndefined();
        expect(onDone).toHaveBeenCalledTimes(1);
    });

    it('re-saving an edited session deletes all previously-persisted steps then recreates the final list in order', () => {
        const onDone = jest.fn();
        render(<SessionCreationScreen workflowId="wf-1" onDone={onDone}/>);
        act(() => {
            document.dispatchEvent(new CustomEvent('workflow-onchange', {detail: [{id: 'wf-1', name: 'Remise des diplômes', color: '#378ADD', createdAt: '2026-01-01'}]}));
        });
        act(() => {
            document.dispatchEvent(new CustomEvent('step-onchange', {detail: [
                {id: 'step-1', type: 'time', name: 'Impros', impro: '3', minutes: '2', createdAt: '2026-01-01'},
            ]}));
        });

        fireEvent.click(screen.getByRole('button', {name: 'Image'}));
        fireEvent.click(screen.getAllByRole('button', {name: 'Monter'})[1]);

        // two steps now exist (Image reordered to the front, then the persisted Time step) —
        // open the first row's editor (Image) by index, since both rows share the same aria-label
        fireEvent.click(screen.getAllByRole('button', {name: "Modifier l'étape"})[0]);
        const file = new File(['img'], 'logo.png', {type: 'image/png'});
        fireEvent.change(screen.getByLabelText('Image'), {target: {files: [file]}});

        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(window.electronAPI.workflowSave).toHaveBeenCalledWith(expect.objectContaining({
            id: 'wf-1', name: 'Remise des diplômes', createdAt: '2026-01-01',
        }));
        expect(window.electronAPI.workflowSave.mock.calls[0][0]).not.toHaveProperty('color');
        expect(window.electronAPI.stepRemove).toHaveBeenCalledWith('wf-1', 'step-1');
        expect(window.electronAPI.stepSave).toHaveBeenNthCalledWith(1, expect.objectContaining({
            workflowId: 'wf-1',
            value: expect.objectContaining({type: 'image', file}),
            afterIndex: undefined,
        }));
        expect(window.electronAPI.stepSave).toHaveBeenNthCalledWith(2, expect.objectContaining({
            workflowId: 'wf-1',
            value: expect.objectContaining({type: 'time', name: 'Impros'}),
            afterIndex: 0,
        }));
        expect(window.electronAPI.stepSave.mock.calls[1][0].value.createdAt).toBeUndefined();
        expect(onDone).toHaveBeenCalledTimes(1);
    });
});

describe('SessionCreationScreen - media issue highlighting', () => {
    beforeEach(() => {
        window.electronAPI = {
            workflowFetch: jest.fn(),
            themeFetch: jest.fn(),
            stepFetch: jest.fn(),
            workflowSave: jest.fn(),
            stepSave: jest.fn(),
            stepRemove: jest.fn(),
        };
        checkLocalSteps.mockReset().mockResolvedValue([]);
    });

    // the media check is debounced ~300ms after the steps signature settles; wait it out inside
    // act() so the resulting setState is flushed before assertions run
    async function flushMediaCheck() {
        await act(async () => {
            await new Promise(resolve => setTimeout(resolve, 350));
        });
    }

    function seedExistingSession(step) {
        act(() => {
            document.dispatchEvent(new CustomEvent('workflow-onchange', {detail: [
                {id: 'wf-1', name: 'Remise des diplômes', color: '#378ADD', createdAt: '2026-01-01'},
            ]}));
        });
        act(() => {
            document.dispatchEvent(new CustomEvent('step-onchange', {detail: [step]}));
        });
    }

    it('highlights a step whose media check reports "missing": badge in the closed header, message and path once opened, banner with the right count', async () => {
        checkLocalSteps.mockResolvedValue([
            {id: 'step-1', stepId: 'step-1', name: 'Logo établissement', src: '/tmp/logo.png', code: 'missing', type: 'image'},
        ]);
        render(<SessionCreationScreen workflowId="wf-1" onDone={() => {}}/>);
        seedExistingSession({id: 'step-1', type: 'image', name: 'Logo établissement', src: '/tmp/logo.png', createdAt: '2026-01-01'});

        await flushMediaCheck();

        // badge visible with the accordion still closed
        expect(screen.getByText('Fichier inutilisable')).toBeTruthy();
        // summary banner with the right count
        expect(screen.getByText('1 étape(s) ont un fichier inutilisable')).toBeTruthy();

        // open the accordion: the full message with the path appears in the body
        fireEvent.click(screen.getByRole('button', {name: "Modifier l'étape"}));
        expect(screen.getByText('Fichier introuvable : /tmp/logo.png')).toBeTruthy();
    });

    it('shows no badge and no banner when every media step checks out ok', async () => {
        checkLocalSteps.mockResolvedValue([
            {id: 'step-1', stepId: 'step-1', name: 'Logo établissement', src: '/tmp/logo.png', code: 'ok', type: 'image'},
        ]);
        render(<SessionCreationScreen workflowId="wf-1" onDone={() => {}}/>);
        seedExistingSession({id: 'step-1', type: 'image', name: 'Logo établissement', src: '/tmp/logo.png', createdAt: '2026-01-01'});

        await flushMediaCheck();

        expect(screen.queryByText('Fichier inutilisable')).toBeNull();
        expect(screen.queryByText(/étape\(s\) ont un fichier inutilisable/)).toBeNull();
    });

    it('does not warn about a state update on an unmounted component when the media check resolves after unmount', async () => {
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
        checkLocalSteps.mockResolvedValue([
            {id: 'step-1', stepId: 'step-1', name: 'Logo établissement', src: '/tmp/logo.png', code: 'missing', type: 'image'},
        ]);
        const {unmount} = render(<SessionCreationScreen workflowId="wf-1" onDone={() => {}}/>);
        seedExistingSession({id: 'step-1', type: 'image', name: 'Logo établissement', src: '/tmp/logo.png', createdAt: '2026-01-01'});

        unmount();
        await flushMediaCheck();

        expect(consoleError).not.toHaveBeenCalled();
        consoleError.mockRestore();
    });
});

describe('SessionCreationScreen - navigation guard', () => {
    beforeEach(() => {
        window.electronAPI = {
            workflowFetch: jest.fn(),
            themeFetch: jest.fn(),
            stepFetch: jest.fn(),
            workflowSave: jest.fn(),
            stepSave: jest.fn(),
            stepRemove: jest.fn(),
        };
        checkLocalSteps.mockReset().mockResolvedValue([]);
    });

    function seedExisting() {
        act(() => {
            document.dispatchEvent(new CustomEvent('workflow-onchange', {detail: [{id: 'wf-1', name: 'Remise des diplômes', color: '#378ADD', createdAt: '2026-01-01'}]}));
        });
        act(() => {
            document.dispatchEvent(new CustomEvent('step-onchange', {detail: [{id: 'step-1', type: 'time', name: 'Impro', impro: '1', minutes: '2', createdAt: '2026-01-01'}]}));
        });
    }

    it('is not dirty after loading an existing workflow', () => {
        const guardRef = {current: null};
        render(<SessionCreationScreen workflowId="wf-1" onDone={() => {}} guardRef={guardRef}/>);
        seedExisting();

        expect(guardRef.current.isDirty()).toBe(false);
    });

    it('is dirty after renaming the session', () => {
        const guardRef = {current: null};
        render(<SessionCreationScreen workflowId="wf-1" onDone={() => {}} guardRef={guardRef}/>);
        seedExisting();
        fireEvent.change(screen.getByLabelText('Nom de la session'), {target: {value: 'Autre nom'}});

        expect(guardRef.current.isDirty()).toBe(true);
    });

    it('is dirty after adding a step', () => {
        const guardRef = {current: null};
        render(<SessionCreationScreen workflowId={null} onDone={() => {}} guardRef={guardRef}/>);
        expect(guardRef.current.isDirty()).toBe(false);
        fireEvent.click(screen.getByRole('button', {name: 'Image'}));

        expect(guardRef.current.isDirty()).toBe(true);
    });

    it('stays clean when a step is only toggled open', () => {
        const guardRef = {current: null};
        render(<SessionCreationScreen workflowId="wf-1" onDone={() => {}} guardRef={guardRef}/>);
        seedExisting();
        fireEvent.click(screen.getByRole('button', {name: "Modifier l'étape"}));

        expect(guardRef.current.isDirty()).toBe(false);
    });

    it('save() returns false when the session is invalid and true (clearing dirty) when valid', () => {
        const guardRef = {current: null};
        const onDone = jest.fn();
        render(<SessionCreationScreen workflowId={null} onDone={onDone} guardRef={guardRef}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Time'}));

        let result;
        act(() => { result = guardRef.current.save(); });
        expect(result).toBe(false);
        expect(window.electronAPI.workflowSave).not.toHaveBeenCalled();

        fireEvent.change(screen.getByLabelText('Nom de la session'), {target: {value: 'Remise des diplômes'}});
        act(() => { result = guardRef.current.save(); });
        expect(result).toBe(true);
        expect(window.electronAPI.workflowSave).toHaveBeenCalledTimes(1);
        expect(guardRef.current.isDirty()).toBe(false);
        expect(onDone).not.toHaveBeenCalled();
    });

    it('the Enregistrer button still calls onDone after a valid save', () => {
        const onDone = jest.fn();
        render(<SessionCreationScreen workflowId={null} onDone={onDone}/>);
        fireEvent.change(screen.getByLabelText('Nom de la session'), {target: {value: 'Remise des diplômes'}});
        fireEvent.click(screen.getByRole('button', {name: 'Enregistrer'}));

        expect(onDone).toHaveBeenCalledTimes(1);
    });
});
