const ExportWorkflowUseCase = require('../ExportWorkflowUseCase.js');
const StepFactory = require('../../../entity/step/StepFactory.js');

const build = ({steps, check, workflow = {}, theme = null}) => {
    const zipWriter = {write: jest.fn().mockResolvedValue(undefined)};
    const checkMediaFilesUseCase = {
        execute: jest.fn(check || (async (items) => items.map((i) => ({...i, code: 'ok'})))),
    };
    const useCase = new ExportWorkflowUseCase(
        {execute: jest.fn().mockResolvedValue([{id: 'wf1', name: 'Show', color: '#fff', createdAt: 'x', ...workflow}])},
        {execute: jest.fn().mockResolvedValue(steps)},
        checkMediaFilesUseCase,
        zipWriter,
        () => '1.2.3',
        {getById: jest.fn().mockResolvedValue(theme)}
    );
    return {useCase, zipWriter, checkMediaFilesUseCase};
};

describe('ExportWorkflowUseCase', () => {
    it('writes a manifest with relative src, deduplicated media and no ids/dates', async () => {
        const steps = [
            {id: 's1', type: 'image', name: 'A', src: '/a/pic.png', scale: 50, createdAt: 'c', updatedAt: 'u'},
            {id: 's2', type: 'time', name: 'T', minutes: 3},
            {id: 's3', type: 'video', name: 'B', src: '/a/pic.png', loop: true},
            {id: 's4', type: 'dubbing-video', name: 'C', src: '/b/clip.mp4'},
        ];
        const {useCase, zipWriter} = build({steps});

        const result = await useCase.execute('wf1', '/out.zip');

        expect(result).toEqual({ok: true, path: '/out.zip'});
        const [dest, {json, files}] = zipWriter.write.mock.calls[0];
        expect(dest).toBe('/out.zip');
        expect(files).toEqual([
            {source: '/a/pic.png', name: 'media/1-pic.png'},
            {source: '/b/clip.mp4', name: 'media/2-clip.mp4'},
        ]);
        expect(json.name).toBe('session.json');
        const manifest = JSON.parse(json.content);
        expect(manifest).toMatchObject({format: 'kaeros-session', version: 1, appVersion: '1.2.3', workflow: {name: 'Show', color: '#fff'}});
        expect(manifest.steps.map((s) => s.src)).toEqual(['media/1-pic.png', undefined, 'media/1-pic.png', 'media/2-clip.mp4']);
        expect(manifest.steps[0]).toMatchObject({type: 'image', name: 'A', scale: 50});
        for (const step of manifest.steps) {
            expect(step).not.toHaveProperty('id');
            expect(step).not.toHaveProperty('createdAt');
            expect(step).not.toHaveProperty('updatedAt');
        }
    });

    it('exports revealSrc to media/ sharing the deduplication map, only when set', async () => {
        const steps = [
            {id: 's1', type: 'dubbing-video', name: 'A', src: '/b/clip.mp4', revealSrc: '/a/reveal.png', revealScale: 60},
            {id: 's2', type: 'image', name: 'B', src: '/a/reveal.png'},
            {id: 's3', type: 'dubbing-video', name: 'C', src: '/b/clip.mp4', revealSrc: null, revealScale: 80},
        ];
        const {useCase, zipWriter} = build({steps});

        await useCase.execute('wf1', '/out.zip');

        const [, {json, files}] = zipWriter.write.mock.calls[0];
        expect(files).toEqual([
            {source: '/b/clip.mp4', name: 'media/1-clip.mp4'},
            {source: '/a/reveal.png', name: 'media/2-reveal.png'},
        ]);
        const manifest = JSON.parse(json.content);
        expect(manifest.steps[0]).toMatchObject({src: 'media/1-clip.mp4', revealSrc: 'media/2-reveal.png', revealScale: 60});
        expect(manifest.steps[1].src).toBe('media/2-reveal.png');
        expect(manifest.steps[2].revealSrc).toBeNull();
    });

    it('exports a cut dubbing step with the cut file only, once, as src and cutSrc', async () => {
        const step = StepFactory.fromData({
            type: 'dubbing-video', id: 's1', name: 'A', src: '/orig/clip.mp4', cutSrc: '/cuts/cut.mp4',
            segments: [{startOffsetMs: 1000, endOffsetMs: 3000, fadeInMs: 500, fadeOutMs: 500}],
        });
        const {useCase, zipWriter, checkMediaFilesUseCase} = build({steps: [step]});

        await useCase.execute('wf1', '/out.zip');

        expect(checkMediaFilesUseCase.execute.mock.calls[0][0].map((i) => i.src)).toEqual(['/cuts/cut.mp4']);
        const [, {json, files}] = zipWriter.write.mock.calls[0];
        expect(files).toEqual([{source: '/cuts/cut.mp4', name: 'media/1-cut.mp4'}]);
        const manifest = JSON.parse(json.content);
        expect(manifest.steps[0].src).toBe('media/1-cut.mp4');
        expect(manifest.steps[0].cutSrc).toBe('media/1-cut.mp4');
        expect(manifest.steps[0].segments).toEqual([{startOffsetMs: 0, endOffsetMs: 2000, fadeInMs: 0, fadeOutMs: 0}]);
    });

    it('refuses the export when a media is missing and writes nothing', async () => {
        const {useCase, zipWriter} = build({
            steps: [{id: 's1', type: 'image', name: 'A', src: '/gone.png'}],
            check: async (items) => items.map((i) => ({...i, code: 'missing'})),
        });

        const result = await useCase.execute('wf1', '/out.zip');

        expect(result.ok).toBe(false);
        expect(result.issues).toEqual([expect.objectContaining({id: 's1', code: 'missing', src: '/gone.png'})]);
        expect(zipWriter.write).not.toHaveBeenCalled();
    });

    it('returns not-found for an unknown workflow', async () => {
        const {useCase} = build({steps: []});

        expect(await useCase.execute('nope', '/out.zip')).toEqual({ok: false, error: 'not-found'});
    });

    it('returns a write error when the zip writer fails', async () => {
        const {useCase, zipWriter} = build({steps: []});
        zipWriter.write.mockRejectedValue(new Error('disk full'));

        expect(await useCase.execute('wf1', '/out.zip')).toEqual({ok: false, error: 'write'});
    });

    describe('theme', () => {
        const theme = {id: 't1', name: 'Noel', imageBackground: '/t/img.png', dubbingBackground: '/a/pic.png'};

        it('exports the theme backgrounds in media/, sharing deduplication with steps', async () => {
            const {useCase, zipWriter} = build({
                steps: [{id: 's1', type: 'image', name: 'A', src: '/a/pic.png'}],
                workflow: {themeId: 't1'},
                theme,
            });

            await useCase.execute('wf1', '/out.zip');

            const [, {json, files}] = zipWriter.write.mock.calls[0];
            expect(files).toEqual([
                {source: '/a/pic.png', name: 'media/1-pic.png'},
                {source: '/t/img.png', name: 'media/2-img.png'},
            ]);
            expect(JSON.parse(json.content).workflow.theme).toEqual({
                name: 'Noel', imageBackground: 'media/2-img.png', dubbingBackground: 'media/1-pic.png',
            });
        });

        it('writes null for an undefined background', async () => {
            const {useCase, zipWriter} = build({
                steps: [], workflow: {themeId: 't1'}, theme: {...theme, dubbingBackground: null},
            });

            await useCase.execute('wf1', '/out.zip');

            const manifest = JSON.parse(zipWriter.write.mock.calls[0][1].json.content);
            expect(manifest.workflow.theme).toEqual({name: 'Noel', imageBackground: 'media/1-img.png', dubbingBackground: null});
        });

        it('has no theme key when the theme is missing or unset', async () => {
            for (const ctx of [build({steps: [], workflow: {themeId: 'gone'}, theme: null}), build({steps: []})]) {
                await ctx.useCase.execute('wf1', '/out.zip');
                const manifest = JSON.parse(ctx.zipWriter.write.mock.calls[0][1].json.content);
                expect(manifest.workflow).not.toHaveProperty('theme');
            }
        });

        it('refuses the export when a theme background is missing', async () => {
            const {useCase, zipWriter} = build({
                steps: [], workflow: {themeId: 't1'}, theme,
                check: async (items) => items.map((i) => ({...i, code: 'missing'})),
            });

            const result = await useCase.execute('wf1', '/out.zip');

            expect(result.ok).toBe(false);
            expect(result.issues.map((i) => i.id)).toEqual(['theme:t1:imageBackground', 'theme:t1:dubbingBackground']);
            expect(zipWriter.write).not.toHaveBeenCalled();
        });
    });
});
