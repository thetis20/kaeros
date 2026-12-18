const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const ImportWorkflowUseCase = require('../ImportWorkflowUseCase.js');

describe('ImportWorkflowUseCase', () => {
    let base;
    let mediaRoot;

    beforeEach(async () => {
        base = await fs.mkdtemp(path.join(os.tmpdir(), 'kaeros-test-'));
        mediaRoot = path.join(base, 'userMedia');
    });

    afterEach(async () => {
        await fs.rm(base, {recursive: true, force: true});
    });

    const build = (manifest, files = {}, {extraEntries, themes = [], failStep = false} = {}) => {
        let extractedTo;
        const zipReader = {
            extract: jest.fn(async (zip, dest) => {
                extractedTo = dest;
                if (manifest !== undefined) {
                    await fs.writeFile(path.join(dest, 'session.json'), typeof manifest === 'string' ? manifest : JSON.stringify(manifest));
                }
                for (const [name, content] of Object.entries(files)) {
                    await fs.mkdir(path.dirname(path.join(dest, name)), {recursive: true});
                    await fs.writeFile(path.join(dest, name), content);
                }
                if (extraEntries) await extraEntries(dest);
            }),
        };
        const created = [];
        const createWorkflowUseCase = {execute: jest.fn(async (w) => created.push(w))};
        const createStepUseCase = {execute: failStep ? jest.fn().mockRejectedValue(new Error('boom')) : jest.fn().mockResolvedValue(undefined)};
        const themeRepository = {
            getAll: jest.fn(async () => themes),
            create: jest.fn(async (t) => { themes.push(t); }),
            delete: jest.fn().mockResolvedValue(undefined),
        };
        const deleteWorkflowUseCase = {execute: jest.fn().mockResolvedValue(undefined)};
        const useCase = new ImportWorkflowUseCase(
            zipReader, createWorkflowUseCase, createStepUseCase, deleteWorkflowUseCase,
            (id) => path.join(mediaRoot, id),
            themeRepository
        );
        return {useCase, themeRepository, themes, createWorkflowUseCase, createStepUseCase, deleteWorkflowUseCase, getTmp: () => extractedTo};
    };

    const manifest = (steps, over = {}) => ({
        format: 'kaeros-session', version: 1, workflow: {name: 'Show'}, steps, ...over,
    });

    it('imports with new ids, absolute src and preserved order, then cleans the temp dir', async () => {
        const m = manifest([
            {type: 'image', name: 'A', src: 'media/1-pic.png', scale: 40},
            {type: 'time', name: 'T', impro: false, minutes: 2},
            {type: 'video', name: 'B', src: 'media/1-pic.png', loop: false},
        ]);
        const ctx = build(m, {'media/1-pic.png': 'IMG'});

        const result = await ctx.useCase.execute('/in.zip');

        expect(result.ok).toBe(true);
        const workflow = ctx.createWorkflowUseCase.execute.mock.calls[0][0];
        expect(workflow).toMatchObject({id: result.workflowId, name: 'Show'});

        const calls = ctx.createStepUseCase.execute.mock.calls;
        expect(calls.map(([wid, , idx]) => [wid, idx])).toEqual([
            [result.workflowId, -1], [result.workflowId, 0], [result.workflowId, 1],
        ]);
        const steps = calls.map((c) => c[1]);
        expect(steps.map((s) => s.name)).toEqual(['A', 'T', 'B']);
        expect(new Set(steps.map((s) => s.id)).size).toBe(3);
        const expectedSrc = path.join(mediaRoot, result.workflowId, '1-pic.png');
        expect(steps[0].src).toBe(expectedSrc);
        expect(steps[2].src).toBe(expectedSrc);
        expect(await fs.readFile(expectedSrc, 'utf8')).toBe('IMG');
        await expect(fs.access(ctx.getTmp())).rejects.toThrow();
    });

    it('imports a legacy manifest carrying a workflow color and ignores it', async () => {
        const ctx = build(manifest([], {workflow: {name: 'Show', color: '#fff'}}));

        const result = await ctx.useCase.execute('/in.zip');

        expect(result.ok).toBe(true);
        const workflow = ctx.createWorkflowUseCase.execute.mock.calls[0][0];
        expect(workflow.name).toBe('Show');
        expect(workflow).not.toHaveProperty('color');
    });

    it('imports the revealSrc of a dubbing-video step as an absolute path and copies the file', async () => {
        const m = manifest([
            {type: 'dubbing-video', name: 'D', src: 'media/1-clip.mp4', description: 'd', time: '2min', revealSrc: 'media/2-reveal.png', revealScale: 60},
            {type: 'dubbing-video', name: 'E', src: 'media/1-clip.mp4', description: 'd', time: '2min', revealSrc: null},
        ]);
        const ctx = build(m, {'media/1-clip.mp4': 'VID', 'media/2-reveal.png': 'REV'});

        const result = await ctx.useCase.execute('/in.zip');

        expect(result.ok).toBe(true);
        const steps = ctx.createStepUseCase.execute.mock.calls.map((c) => c[1]);
        const dir = path.join(mediaRoot, result.workflowId);
        expect(steps[0].revealSrc).toBe(path.join(dir, '2-reveal.png'));
        expect(steps[0].revealScale).toBe(60);
        expect(await fs.readFile(path.join(dir, '2-reveal.png'), 'utf8')).toBe('REV');
        expect(steps[1].revealSrc).toBeNull();
        expect(steps[1].revealScale).toBe(80);
    });

    it('rejects a revealSrc escaping media/', async () => {
        const m = manifest([
            {type: 'dubbing-video', name: 'D', src: 'media/1-clip.mp4', description: 'd', time: '2min', revealSrc: '../session.json'},
        ]);
        const ctx = build(m, {'media/1-clip.mp4': 'VID'});

        const result = await ctx.useCase.execute('/in.zip');

        expect(result).toEqual({ok: false, error: 'invalid'});
        expect(ctx.createStepUseCase.execute).not.toHaveBeenCalled();
    });

    it('rejects an invalid format', async () => {
        const ctx = build(manifest([], {format: 'other'}));
        expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'invalid'});
        expect(ctx.createWorkflowUseCase.execute).not.toHaveBeenCalled();
    });

    it('rejects a missing or unparsable manifest', async () => {
        expect(await build(undefined).useCase.execute('/in.zip')).toEqual({ok: false, error: 'invalid'});
        expect(await build('{nope').useCase.execute('/in.zip')).toEqual({ok: false, error: 'invalid'});
    });

    it('rejects an unsupported version', async () => {
        const ctx = build(manifest([], {version: 2}));
        expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'version'});
    });

    it('rejects an unknown step type and creates nothing', async () => {
        const ctx = build(manifest([{type: 'martian', name: 'X'}]));
        expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'step'});
        expect(ctx.createWorkflowUseCase.execute).not.toHaveBeenCalled();
    });

    it('rejects an invalid step (scale out of range)', async () => {
        const ctx = build(manifest([{type: 'image', name: 'A', src: 'media/1-a.png', scale: 500}]), {'media/1-a.png': 'x'});
        expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'step'});
        expect(ctx.createWorkflowUseCase.execute).not.toHaveBeenCalled();
        await expect(fs.access(mediaRoot)).rejects.toThrow();
    });

    it.each([
        ['parent traversal', '../session.json'],
        ['escape from media', 'media/../session.json'],
        ['absolute path', '/etc/passwd'],
        ['missing file', 'media/nope.png'],
        ['empty', ''],
    ])('refuses a src that is not a real file in media/ (%s)', async (_label, src) => {
        const ctx = build(manifest([{type: 'image', name: 'A', src}]), {'media/ok.png': 'x'});
        const result = await ctx.useCase.execute('/in.zip');
        expect(result.ok).toBe(false);
        expect(ctx.createWorkflowUseCase.execute).not.toHaveBeenCalled();
    });

    it('refuses a symlink pointing outside media/', async () => {
        const secret = path.join(base, 'secret.txt');
        await fs.writeFile(secret, 'secret');
        const ctx = build(manifest([{type: 'image', name: 'A', src: 'media/1-link.png'}]), {}, {
            extraEntries: async (dest) => {
                await fs.mkdir(path.join(dest, 'media'), {recursive: true});
                await fs.symlink(secret, path.join(dest, 'media', '1-link.png'));
            },
        });
        const result = await ctx.useCase.execute('/in.zip');
        expect(result).toEqual({ok: false, error: 'invalid'});
        expect(ctx.createWorkflowUseCase.execute).not.toHaveBeenCalled();
    });

    it('rolls back the workflow and media dir when step creation fails', async () => {
        const m = manifest([{type: 'image', name: 'A', src: 'media/1-a.png'}, {type: 'time', name: 'T', minutes: 1}]);
        const ctx = build(m, {'media/1-a.png': 'x'});
        ctx.createStepUseCase.execute
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error('boom'));

        const result = await ctx.useCase.execute('/in.zip');

        expect(result.ok).toBe(false);
        const workflowId = ctx.createWorkflowUseCase.execute.mock.calls[0][0].id;
        expect(ctx.deleteWorkflowUseCase.execute).toHaveBeenCalledWith(workflowId);
        await expect(fs.access(path.join(mediaRoot, workflowId))).rejects.toThrow();
        await expect(fs.access(ctx.getTmp())).rejects.toThrow();
    });

    describe('theme', () => {
        const withTheme = (theme) => manifest([], {workflow: {name: 'Show', theme}});

        it('creates the theme with staged backgrounds and sets themeId', async () => {
            const ctx = build(
                withTheme({name: 'Noel', imageBackground: 'media/1-a.png', dubbingBackground: null}),
                {'media/1-a.png': 'BG'}
            );

            const result = await ctx.useCase.execute('/in.zip');

            expect(result.ok).toBe(true);
            const created = ctx.themeRepository.create.mock.calls[0][0];
            expect(created).toMatchObject({name: 'Noel', dubbingBackground: null});
            expect(created.imageBackground).toBe(path.join(mediaRoot, result.workflowId, '1-a.png'));
            expect(await fs.readFile(created.imageBackground, 'utf8')).toBe('BG');
            expect(ctx.createWorkflowUseCase.execute.mock.calls[0][0].themeId).toBe(created.id);
        });

        it('reuses an existing theme with the same name, ignoring case and spaces', async () => {
            const ctx = build(
                withTheme({name: ' noel ', imageBackground: null, dubbingBackground: null}),
                {},
                {themes: [{id: 'old', name: 'Noel'}]}
            );

            await ctx.useCase.execute('/in.zip');

            expect(ctx.themeRepository.create).not.toHaveBeenCalled();
            expect(ctx.createWorkflowUseCase.execute.mock.calls[0][0].themeId).toBe('old');
        });

        it('refuses a theme background escaping media/', async () => {
            const ctx = build(withTheme({name: 'Noel', imageBackground: '../session.json', dubbingBackground: null}));

            const result = await ctx.useCase.execute('/in.zip');

            expect(result).toEqual({ok: false, error: 'invalid'});
            expect(ctx.themeRepository.create).not.toHaveBeenCalled();
        });

        it('deletes the created theme when a later step fails', async () => {
            const m = manifest([{type: 'time', name: 'T', impro: false, minutes: 2}], {
                workflow: {name: 'Show', theme: {name: 'Noel', imageBackground: null, dubbingBackground: null}},
            });
            const ctx = build(m, {}, {failStep: true});

            const result = await ctx.useCase.execute('/in.zip');

            expect(result.ok).toBe(false);
            const created = ctx.themeRepository.create.mock.calls[0][0];
            expect(ctx.themeRepository.delete).toHaveBeenCalledWith(created.id);
        });

        it('leaves a reused theme alone on rollback and imports old manifests without theme', async () => {
            const old = build(manifest([]));
            const result = await old.useCase.execute('/in.zip');
            expect(result.ok).toBe(true);
            expect(old.themeRepository.create).not.toHaveBeenCalled();
            expect(old.createWorkflowUseCase.execute.mock.calls[0][0].themeId).toBeNull();
        });
    });
});
