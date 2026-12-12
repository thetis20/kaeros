const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const ImportHistoricalDataUseCase = require('../ImportHistoricalDataUseCase.js');

describe('ImportHistoricalDataUseCase', () => {
    let base;
    let dataDir;

    beforeEach(async () => {
        base = await fs.mkdtemp(path.join(os.tmpdir(), 'kaeros-test-'));
        dataDir = path.join(base, 'userData', 'cetait-ici');
    });

    afterEach(async () => {
        await fs.rm(base, {recursive: true, force: true});
    });

    const validManifest = {
        format: 'kaeros-cetait-ici', version: 1, generatedAt: '2026-01-01',
        meteo: {ville: 'Angers', debut: '1970-01-01', fin: '1970-01-02', jours: 2},
        evenements: {debut: '1970-01-01', fin: '1970-01-02', jours: 2},
    };

    const build = (files) => {
        let extractedTo;
        const zipReader = {
            extract: jest.fn(async (zip, dest) => {
                extractedTo = dest;
                for (const [name, content] of Object.entries(files)) {
                    await fs.writeFile(path.join(dest, name), typeof content === 'string' ? content : JSON.stringify(content));
                }
            }),
        };
        const repository = {reset: jest.fn()};
        const useCase = new ImportHistoricalDataUseCase(zipReader, repository, dataDir);
        return {useCase, zipReader, repository, getTmp: () => extractedTo};
    };

    const validFiles = (over = {}) => ({
        'meteo-angers.json': {'1970-01-01': [1, 2, 'Beau']},
        'evenements.json': {'1970-01-01': [[5, 'Evenement']]},
        'manifest.json': validManifest,
        ...over,
    });

    const exists = (target) => fs.access(target).then(() => true, () => false);

    it('copies the files into the data dir, resets the repository and cleans the temp dir', async () => {
        const ctx = build(validFiles());

        const result = await ctx.useCase.execute('/in.zip');

        expect(result).toEqual({ok: true, manifest: validManifest});
        expect(JSON.parse(await fs.readFile(path.join(dataDir, 'meteo-angers.json'), 'utf8'))).toEqual({'1970-01-01': [1, 2, 'Beau']});
        expect(JSON.parse(await fs.readFile(path.join(dataDir, 'evenements.json'), 'utf8'))).toEqual({'1970-01-01': [[5, 'Evenement']]});
        expect(JSON.parse(await fs.readFile(path.join(dataDir, 'manifest.json'), 'utf8'))).toEqual(validManifest);
        expect(await fs.readdir(dataDir)).not.toContain('manifest.json.tmp');
        expect(ctx.repository.reset).toHaveBeenCalledTimes(1);
        expect(await exists(ctx.getTmp())).toBe(false);
    });

    it('imports films.json before the manifest when present', async () => {
        const films = {'1970-01-01': [[7, 'Film', 'Real']]};
        const ctx = build(validFiles({'films.json': films}));

        expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: true, manifest: validManifest});
        expect(JSON.parse(await fs.readFile(path.join(dataDir, 'films.json'), 'utf8'))).toEqual(films);
        expect(await fs.readdir(dataDir)).not.toContain('films.json.tmp');
    });

    it('removes a previously imported films.json when the zip has none', async () => {
        await fs.mkdir(dataDir, {recursive: true});
        await fs.writeFile(path.join(dataDir, 'films.json'), '{"1970-01-01": []}');
        const ctx = build(validFiles());

        expect((await ctx.useCase.execute('/in.zip')).ok).toBe(true);
        expect(await exists(path.join(dataDir, 'films.json'))).toBe(false);
    });

    it('rejects an invalid films.json and keeps the existing data', async () => {
        for (const content of ['not json', '[]', 'null']) {
            const ctx = build(validFiles({'films.json': content}));

            expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'invalid'});
            expect(ctx.repository.reset).not.toHaveBeenCalled();
            expect(await exists(path.join(dataDir, 'manifest.json'))).toBe(false);
        }
    });

    it('imports musique.json when present', async () => {
        const musique = {'1970-01-03': ['Artiste', 'Titre']};
        const ctx = build(validFiles({'musique.json': musique}));

        expect((await ctx.useCase.execute('/in.zip')).ok).toBe(true);
        expect(JSON.parse(await fs.readFile(path.join(dataDir, 'musique.json'), 'utf8'))).toEqual(musique);
        expect(await fs.readdir(dataDir)).not.toContain('musique.json.tmp');
    });

    it('imports without musique.json and removes a previously imported one', async () => {
        await fs.mkdir(dataDir, {recursive: true});
        await fs.writeFile(path.join(dataDir, 'musique.json'), '{}');
        const ctx = build(validFiles());

        expect((await ctx.useCase.execute('/in.zip')).ok).toBe(true);
        expect(await exists(path.join(dataDir, 'musique.json'))).toBe(false);
    });

    it('rejects an invalid musique.json and keeps the existing data', async () => {
        for (const content of ['not json', '[]', 'null']) {
            const ctx = build(validFiles({'musique.json': content}));

            expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'invalid'});
            expect(ctx.repository.reset).not.toHaveBeenCalled();
            expect(await exists(path.join(dataDir, 'manifest.json'))).toBe(false);
        }
    });

    it('rejects a zip without manifest', async () => {
        const files = validFiles();
        delete files['manifest.json'];
        const ctx = build(files);

        expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'invalid'});
        expect(ctx.repository.reset).not.toHaveBeenCalled();
        expect(await exists(dataDir)).toBe(false);
        expect(await exists(ctx.getTmp())).toBe(false);
    });

    it('rejects an unparseable manifest', async () => {
        const ctx = build(validFiles({'manifest.json': '{nope'}));

        expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'invalid'});
    });

    it('rejects a wrong format', async () => {
        const ctx = build(validFiles({'manifest.json': {...validManifest, format: 'kaeros-session'}}));

        expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'invalid'});
    });

    it('rejects an unsupported version', async () => {
        const ctx = build(validFiles({'manifest.json': {...validManifest, version: 2}}));

        expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'version'});
        expect(await exists(dataDir)).toBe(false);
    });

    it('rejects invalid or non-object data files', async () => {
        for (const over of [
            {'meteo-angers.json': 'not json'},
            {'evenements.json': []},
            {'meteo-angers.json': 'null'},
        ]) {
            const ctx = build(validFiles(over));

            expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'invalid'});
            expect(ctx.repository.reset).not.toHaveBeenCalled();
            expect(await exists(ctx.getTmp())).toBe(false);
        }
    });

    it('rejects a missing data file', async () => {
        const files = validFiles();
        delete files['evenements.json'];

        expect(await build(files).useCase.execute('/in.zip')).toEqual({ok: false, error: 'invalid'});
    });

    it('rejects a zip that cannot be extracted', async () => {
        const ctx = build(validFiles());
        ctx.zipReader.extract.mockRejectedValue(new Error('corrupt'));

        expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'invalid'});
    });

    it('returns generic on an unexpected error and still cleans up', async () => {
        const ctx = build(validFiles());
        ctx.repository.reset.mockImplementation(() => {
            throw new Error('boom');
        });

        expect(await ctx.useCase.execute('/in.zip')).toEqual({ok: false, error: 'generic'});
        expect(await exists(ctx.getTmp())).toBe(false);
    });
});
