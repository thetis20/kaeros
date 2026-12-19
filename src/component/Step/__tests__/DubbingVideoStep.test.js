import '../../../lib/i18n';
import {render, screen, fireEvent, waitFor, act} from '@testing-library/react';
import DubbingVideoStep, {validate} from '../DubbingVideoStep';
import {probeDurationMs} from '../../../lib/mediaProbe';

jest.mock('../../../lib/mediaProbe');


describe('DubbingVideoStep validate()', () => {
    it('requires both a source file and a time', () => {
        const errors = validate({}, (key) => key);
        expect(errors.file).toBe('step.form.error.file');
        expect(errors.time).toBe('step.form.error.time');
    });

    it('rejects a blank/whitespace-only time', () => {
        const errors = validate({file: {name: 'clip.mp4'}, time: '   '}, (key) => key);
        expect(errors.time).toBe('step.form.error.time');
    });

    const seg = {startOffsetMs: 0, endOffsetMs: 5000, fadeInMs: 1000, fadeOutMs: 1000};

    it('requires at least one segment', () => {
        const errors = validate({file: {name: 'clip.mp4'}, time: '2min', segments: [], cutSrc: '/cut.mp4'}, (key) => key);
        expect(errors.segments).toBe('step.form.error.segments');
    });

    it('rejects an invalid segment', () => {
        const errors = validate({src: '/a.mp4', time: '2min', segments: [{...seg, endOffsetMs: 0}]}, (key) => key);
        expect(errors.segments).toBe('step.form.error.segments');
    });

    it('requires a cut file when a new source file was chosen', () => {
        const errors = validate({file: {name: 'clip.mp4'}, time: '2min', segments: [seg], cutSrc: null}, (key) => key);
        expect(errors.cut).toBe('step.form.error.cut');
    });

    it('accepts a legacy step that has segments but no cut file', () => {
        const errors = validate({src: '/a.mp4', time: '2min', segments: [seg], cutSrc: null}, (key) => key);
        expect(errors).toEqual({});
    });

    it('accepts a legacy step whose segment runs to the end of the file', () => {
        const errors = validate({src: '/a.mp4', time: '2min', segments: [{...seg, endOffsetMs: null}], cutSrc: null}, (key) => key);
        expect(errors).toEqual({});
    });

    it('accepts a cut step', () => {
        const errors = validate({file: {name: 'clip.mp4'}, time: '2min', segments: [seg], cutSrc: '/cut.mp4'}, (key) => key);
        expect(errors).toEqual({});
    });
});

describe('DubbingVideoStep component', () => {
    beforeEach(() => {
        probeDurationMs.mockReset();
        probeDurationMs.mockResolvedValue(null);
    });

    function renderStep(overrides = {}) {
        const value = {id: 'step-1', ...overrides};
        const setValue = jest.fn();
        const setErrors = jest.fn();
        const errors = overrides.errors || {};
        const utils = render(<DubbingVideoStep value={value} setValue={setValue} errors={errors} setErrors={setErrors}/>);
        return {value, setValue, setErrors, errors, ...utils};
    }

    it('shows the choose labels when no file is set', () => {
        renderStep();
        expect(screen.getByText('Choisir une vidéo')).toBeTruthy();
        expect(screen.getByText('Choisir une image')).toBeTruthy();
    });

    it('offers to replace the video, without showing its file name, when a source exists', () => {
        renderStep({src: '/media/clip.mp4'});
        expect(screen.getByText('Remplacer la vidéo')).toBeTruthy();
        expect(screen.queryByText('clip.mp4')).toBeNull();
    });

    it('shows "Voir l\'extrait" for a source step and opens the preview dialog', () => {
        renderStep({src: '/media/clip.mp4', name: 'Clip'});
        fireEvent.click(screen.getByText('Voir l\'extrait'));
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('hides "Voir l\'extrait" without a source', () => {
        renderStep();
        expect(screen.queryByText('Voir l\'extrait')).toBeNull();
    });

    it('hides "Voir l\'extrait" while a picked file is pending', () => {
        renderStep({src: '/media/clip.mp4', file: {name: 'new.mp4'}});
        expect(screen.queryByText('Voir l\'extrait')).toBeNull();
    });

    it('picking a file updates the value and clears the file error', () => {
        const {setValue, setErrors} = renderStep({errors: {file: 'missing'}});
        const file = new File(['vid'], 'clip.mp4', {type: 'video/mp4'});
        fireEvent.change(screen.getByLabelText('Vidéo'), {target: {files: [file]}});

        expect(setValue).toHaveBeenCalledWith(expect.objectContaining({file}));
        expect(setErrors).toHaveBeenCalledWith(expect.objectContaining({file: undefined}));
    });

    it('fills the empty step name with the picked file name (without extension) when a file is picked', () => {
        const {setValue} = renderStep({type: 'dubbing-video', name: ''});
        const file = new File(['vid'], 'Sketch final.mp4', {type: 'video/mp4'});
        fireEvent.change(screen.getByLabelText('Vidéo'), {target: {files: [file]}});

        expect(setValue).toHaveBeenCalledWith(expect.objectContaining({name: 'Sketch final'}));
    });

    it('does not overwrite an already-set step name when a file is picked', () => {
        const {setValue} = renderStep({type: 'dubbing-video', name: 'Mon étape'});
        const file = new File(['vid'], 'clip.mp4', {type: 'video/mp4'});
        fireEvent.change(screen.getByLabelText('Vidéo'), {target: {files: [file]}});

        expect(setValue).toHaveBeenCalledWith(expect.objectContaining({name: 'Mon étape'}));
    });

    it('fills the step name when it still equals the type default name (untouched since creation)', () => {
        const {setValue} = renderStep({type: 'dubbing-video', name: 'Nouveau doublage'});
        const file = new File(['vid'], 'Sketch final.mp4', {type: 'video/mp4'});
        fireEvent.change(screen.getByLabelText('Vidéo'), {target: {files: [file]}});

        expect(setValue).toHaveBeenCalledWith(expect.objectContaining({name: 'Sketch final'}));
    });

    it('editing the time field updates the value and clears the time error', () => {
        const {setValue, setErrors} = renderStep({time: '', errors: {time: 'missing'}});
        const timeInput = document.querySelector('input[name="time"]');
        fireEvent.change(timeInput, {target: {value: '3min'}});

        expect(setValue).toHaveBeenCalledWith(expect.objectContaining({time: '3min'}));
        expect(setErrors).toHaveBeenCalledWith(expect.objectContaining({time: undefined}));
    });

    it('editing the description field updates the value without touching errors', () => {
        const {setValue, setErrors} = renderStep({description: ''});
        const descriptionInput = document.querySelector('textarea[name="description"]');
        fireEvent.change(descriptionInput, {target: {value: 'Une description'}});

        expect(setValue).toHaveBeenCalledWith(expect.objectContaining({description: 'Une description'}));
        expect(setErrors).not.toHaveBeenCalled();
    });

    it('picking a file clears segments and cutSrc and opens the cut dialog', () => {
        const {setValue} = renderStep({segments: [{startOffsetMs: 0, endOffsetMs: 1000}], cutSrc: '/old.mp4'});
        const file = new File(['vid'], 'clip.mp4', {type: 'video/mp4'});
        fireEvent.change(screen.getByLabelText('Vidéo'), {target: {files: [file]}});

        expect(setValue).toHaveBeenCalledWith(expect.objectContaining({file, segments: [], cutSrc: null}));
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('shows no segments summary nor cut badge', () => {
        renderStep({src: '/cut.mp4', segments: [{startOffsetMs: 0, endOffsetMs: 5000}], cutSrc: '/cut.mp4'});
        expect(screen.queryByText(/séquence/)).toBeNull();
        expect(screen.queryByText('Coupée')).toBeNull();
    });

    it('hides the settings button for a cut step and for a legacy step without a pending file', () => {
        const {unmount} = renderStep({src: '/cut.mp4', cutSrc: '/cut.mp4', segments: []});
        expect(screen.queryByLabelText('Configurer le découpage')).toBeNull();
        unmount();
        renderStep({src: '/a.mp4', segments: []});
        expect(screen.queryByLabelText('Configurer le découpage')).toBeNull();
    });

    it('shows the settings button for a pending file without a cut and opens the dialog', () => {
        renderStep({file: {name: 'a.mp4'}, segments: []});
        fireEvent.click(screen.getByLabelText('Configurer le découpage'));
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('stores segments and cutSrc when the dialog is validated, and clears their errors', async () => {
        window.electronAPI = {dubbingCut: jest.fn().mockResolvedValue('/cut.mp4')};
        const segment = {startOffsetMs: 0, endOffsetMs: 5000, fadeInMs: 1000, fadeOutMs: 1000};
        const {setValue, setErrors} = renderStep({file: {name: 'a.mp4'}, segments: [segment], errors: {segments: 'x', cut: 'y'}});
        fireEvent.click(screen.getByLabelText('Configurer le découpage'));
        fireEvent.click(screen.getByText('Valider'));

        await waitFor(() => expect(setValue).toHaveBeenCalled());
        expect(setErrors).toHaveBeenCalledWith(expect.objectContaining({segments: undefined, cut: undefined}));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('forgets the original once the cut is validated: src becomes the cut file over one full segment', async () => {
        window.electronAPI = {dubbingCut: jest.fn().mockResolvedValue('/cut.mp4')};
        const segments = [
            {startOffsetMs: 0, endOffsetMs: 5000, fadeInMs: 1000, fadeOutMs: 1000},
            {startOffsetMs: 10000, endOffsetMs: 12000, fadeInMs: 500, fadeOutMs: 0},
        ];
        const {value, setValue} = renderStep({src: '/a.mp4', file: {name: 'a.mp4'}, segments});
        fireEvent.click(screen.getByLabelText('Configurer le découpage'));
        fireEvent.click(screen.getByText('Valider'));

        const full = {startOffsetMs: 0, endOffsetMs: 7000, fadeInMs: 0, fadeOutMs: 0};
        await waitFor(() => expect(setValue).toHaveBeenCalledWith({...value, file: undefined, src: '/cut.mp4', cutSrc: '/cut.mp4', segments: [full]}));
        expect(validate(setValue.mock.calls[0][0], (key) => key)).toEqual({time: 'step.form.error.time'});
        expect(validate({...setValue.mock.calls[0][0], time: '15s'}, (key) => key)).toEqual({});
    });

    it('keeps the time at the cut duration after the cut file is probed', async () => {
        probeDurationMs.mockResolvedValue(7000);
        const setValue = jest.fn();
        const full = {startOffsetMs: 0, endOffsetMs: 7000, fadeInMs: 0, fadeOutMs: 0};
        const before = {id: 'step-1', src: '/a.mp4', time: '', segments: [{startOffsetMs: 0, endOffsetMs: 5000}, {startOffsetMs: 10000, endOffsetMs: 12000}]};
        const {rerender} = render(<DubbingVideoStep value={before} setValue={setValue}/>);
        await act(async () => {});
        setValue.mockClear();

        rerender(<DubbingVideoStep value={{...before, src: '/cut.mp4', cutSrc: '/cut.mp4', segments: [full]}} setValue={setValue}/>);
        await act(async () => {});
        expect(probeDurationMs).toHaveBeenLastCalledWith(expect.objectContaining({src: '/cut.mp4'}));
        expect(setValue).toHaveBeenCalledWith(expect.objectContaining({src: '/cut.mp4', time: '15s'}));
    });

    it('keeps segment errors visible on the row', () => {
        renderStep({errors: {segments: 'segments invalides', cut: 'non coupée !'}});
        expect(screen.getByText('segments invalides')).toBeTruthy();
        expect(screen.getByText('non coupée !')).toBeTruthy();
    });

    it('does not probe when there is no source', () => {
        renderStep();
        expect(probeDurationMs).not.toHaveBeenCalled();
    });

    it('fills the time with the sum of the segments rounded to 15 s when the step has no time yet', async () => {
        probeDurationMs.mockResolvedValue(200000);
        const segments = [{startOffsetMs: 30000, endOffsetMs: 100000}, {startOffsetMs: 120000, endOffsetMs: 200000}];
        const {value, setValue, setErrors} = renderStep({
            file: {name: 'clip.mp4'}, time: '', segments, errors: {time: 'missing'},
        });

        await waitFor(() => expect(setValue).toHaveBeenCalledWith({...value, time: '2min30'}));
        expect(setErrors).toHaveBeenCalledWith(expect.objectContaining({time: undefined}));
    });

    it('keeps the saved time of an existing step until its segments change', async () => {
        probeDurationMs.mockResolvedValue(200000);
        const setValue = jest.fn();
        const base = {id: 'step-1', file: {name: 'clip.mp4'}, time: '5min', segments: [{startOffsetMs: 0, endOffsetMs: 200000}]};
        const {rerender} = render(<DubbingVideoStep value={base} setValue={setValue}/>);
        await act(async () => {});
        expect(setValue).not.toHaveBeenCalled();

        const moved = {...base, segments: [{startOffsetMs: 110000, endOffsetMs: 200000}]};
        rerender(<DubbingVideoStep value={moved} setValue={setValue}/>);
        expect(setValue).toHaveBeenCalledWith({...moved, time: '1min30'});
    });

    it('picking a reveal image sets revealFile without touching the main file', () => {
        const {setValue} = renderStep();
        const file = new File(['img'], 'fin.png', {type: 'image/png'});
        fireEvent.change(document.getElementById('step-reveal-file-step-1'), {target: {files: [file]}});

        expect(setValue).toHaveBeenCalledWith(expect.objectContaining({revealFile: file}));
        expect(setValue.mock.calls[0][0].file).toBeUndefined();
    });

    it.each(['step-file-step-1', 'step-reveal-file-step-1'])('clears %s after a pick so the same file can be chosen again', (id) => {
        renderStep();
        const input = document.getElementById(id);
        const setInputValue = jest.fn();
        Object.defineProperty(input, 'value', {configurable: true, get: () => '', set: setInputValue});
        fireEvent.change(input, {target: {files: [new File(['x'], 'clip.mp4', {type: 'video/mp4'})]}});

        expect(setInputValue).toHaveBeenCalledWith('');
    });

    it('hides the reveal controls while no reveal image is set', () => {
        renderStep();
        expect(screen.queryByText('Retirer')).toBeNull();
        expect(document.getElementById('step-reveal-scale-step-1')).toBeNull();
    });

    it('offers to replace the reveal image without its file name, and shows the default scale of 80', () => {
        renderStep({revealSrc: '/media/fin.png'});
        expect(screen.getByText('Remplacer l\'image')).toBeTruthy();
        expect(screen.queryByText('fin.png')).toBeNull();
        expect(document.getElementById('step-reveal-scale-step-1').value).toBe('80');
        expect(screen.getByText('80 %')).toBeTruthy();
    });

    it('the remove button clears the reveal image', () => {
        const {setValue} = renderStep({revealSrc: '/media/fin.png'});
        fireEvent.click(screen.getByText('Retirer'));

        expect(setValue).toHaveBeenCalledWith(expect.objectContaining({revealFile: undefined, revealSrc: null}));
    });

    it('the reveal slider sets revealScale', () => {
        const {setValue} = renderStep({revealSrc: '/media/fin.png'});
        fireEvent.change(document.getElementById('step-reveal-scale-step-1'), {target: {value: '55'}});

        expect(setValue).toHaveBeenCalledWith(expect.objectContaining({revealScale: 55}));
    });
});
