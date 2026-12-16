const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const ImportDataUseCase = require('../ImportDataUseCase.js');
const CreateTagUseCase = require('../../tag/CreateTagUseCase.js');

describe('ImportDataUseCase', () => {
    let base;
    let dataDir;
    let tracksDir;
    let themesDir;

    beforeEach(async () => {
        base = await fs.mkdtemp(path.join(os.tmpdir(), 'kaeros-imp-'));
        dataDir = path.join(base, 'userData', 'cetait-ici');
        tracksDir = path.join(base, 'userData', 'tracks');
        themesDir = path.join(base, 'userData', 'themes');
    });

    afterEach(async () => {
        await fs.rm(base, {recursive: true, force: true});
    });

    const exportManifest = (contents = {}, over = {}) => ({format: 'kaeros-export', version: 1, contents, ...over});

    const build = (files = {}, over = {}) => {
        const dirs = [];
        const zipReader = {
            extract: jest.fn(async (zip, dest) => {
                dirs.push(dest);
                for (const [name, content] of Object.entries(files)) {
                    const target = path.join(dest, name);
                    await fs.mkdir(path.dirname(target), {recursive: true});
                    await fs.writeFile(target, typeof content === 'string' || Buffer.isBuffer(content) ? content : JSON.stringify(content));
                }
            }),
        };
        const tracks = over.tracks || [];
        const tags = over.tags || [];
        const tagRepository = {
            getAll: async () => tags,
            create: async (tag) => { tags.push(tag); },
        };
        const trackRepository = {
            getAll: async () => tracks,
            create: jest.fn(async (track) => { tracks.push(track); }),
            update: jest.fn(async (id, track) => { tracks.splice(tracks.findIndex((t) => t.id === id), 1, track); }),
        };
        const themes = over.themes || [];
        const themeRepository = {
            getAll: async () => themes,
            create: jest.fn(async (theme) => { themes.push(theme); }),
            update: jest.fn(async (id, theme) => { themes.splice(themes.findIndex((t) => t.id === id), 1, theme); }),
        };
        const deps = {
            zipReader,
            importTracksCsvUseCase: {execute: jest.fn()},
            importHistoricalDataUseCase: {execute: jest.fn()},
            importWorkflowUseCase: {importFromDir: jest.fn(async () => ({ok: true, workflowId: 'w'}))},
            trackRepository,
            createTagUseCase: new CreateTagUseCase(tagRepository),
            historicalDayRepository: {reset: jest.fn()},
            dataDir,
            tracksDir,
            themeRepository,
            themesDir,
            ...over.deps,
        };
        return {useCase: new ImportDataUseCase(deps), deps, dirs, tracks, tags, themes};
    };

    const exists = (target) => fs.access(target).then(() => true, () => false);

    it('routes csv files to the csv use case and maps the summary', async () => {
        const ctx = build();
        ctx.deps.importTracksCsvUseCase.execute.mockResolvedValue({ok: true, created: 2, updated: 1, missing: 3, invalid: 4});

        expect(await ctx.useCase.execute('/x/hits.csv')).toEqual({ok: true, imported: {tracks: {created: 2, updated: 1, missing: 3, invalid: 4}}});
        expect(ctx.deps.importTracksCsvUseCase.execute).toHaveBeenCalledWith('/x/hits.csv');
        expect(ctx.deps.zipReader.extract).not.toHaveBeenCalled();
    });

    it('maps csv error codes', async () => {
        const ctx = build();
        ctx.deps.importTracksCsvUseCase.execute.mockResolvedValueOnce({ok: false, error: 'invalid-header'});
        ctx.deps.importTracksCsvUseCase.execute.mockResolvedValueOnce({ok: false, error: 'unreadable'});

        expect(await ctx.useCase.execute('/a.csv')).toEqual({ok: false, error: 'invalid-header'});
        expect(await ctx.useCase.execute('/a.csv')).toEqual({ok: false, error: 'generic'});
    });

    it('delegates legacy cetait-ici archives and fills the imported ranges', async () => {
        const ctx = build({'manifest.json': {format: 'kaeros-cetait-ici', version: 1}});
        ctx.deps.importHistoricalDataUseCase.execute.mockResolvedValue({
            ok: true,
            manifest: {meteo: {debut: 'a', fin: 'b', jours: 1}, evenements: {debut: 'c', fin: 'd'}, musique: {debut: 'e', fin: 'f'}},
        });

        const result = await ctx.useCase.execute('/legacy.zip');

        expect(ctx.deps.importHistoricalDataUseCase.execute).toHaveBeenCalledWith('/legacy.zip');
        expect(result).toEqual({ok: true, imported: {meteo: {debut: 'a', fin: 'b'}, evenements: {debut: 'c', fin: 'd'}, hits: {debut: 'e', fin: 'f'}}});
        expect(await exists(ctx.dirs[0])).toBe(false);
    });

    it('forwards legacy errors', async () => {
        const ctx = build({'manifest.json': {format: 'kaeros-cetait-ici', version: 1}});
        ctx.deps.importHistoricalDataUseCase.execute.mockResolvedValue({ok: false, error: 'version'});

        expect(await ctx.useCase.execute('/legacy.zip')).toEqual({ok: false, error: 'version'});
    });

    it('imports a single session archive from the extracted dir', async () => {
        const ctx = build({'session.json': {format: 'kaeros-session', version: 1}});

        expect(await ctx.useCase.execute('/s.zip')).toEqual({ok: true, imported: {sessions: 1}});
        expect(ctx.deps.importWorkflowUseCase.importFromDir).toHaveBeenCalledWith(ctx.dirs[0]);
        expect(await exists(ctx.dirs[0])).toBe(false);
    });

    it('forwards session errors', async () => {
        const ctx = build({'session.json': {format: 'kaeros-session', version: 1}});
        ctx.deps.importWorkflowUseCase.importFromDir.mockResolvedValue({ok: false, error: 'step'});

        expect(await ctx.useCase.execute('/s.zip')).toEqual({ok: false, error: 'step'});
    });

    it('rejects unknown archives and unreadable zips', async () => {
        expect(await build({'foo.txt': 'x'}).useCase.execute('/z.zip')).toEqual({ok: false, error: 'invalid'});

        const ctx = build();
        ctx.deps.zipReader.extract.mockRejectedValue(new Error('bad zip'));
        expect(await ctx.useCase.execute('/z.zip')).toEqual({ok: false, error: 'invalid'});
    });

    it('rejects an unsupported kaeros-export version', async () => {
        const ctx = build({'manifest.json': exportManifest({}, {version: 2})});

        expect(await ctx.useCase.execute('/e.zip')).toEqual({ok: false, error: 'version'});
    });

    describe('kaeros-export archives', () => {
        it('merges cetait-ici parts, keeps the others and resets the repository', async () => {
            await fs.mkdir(dataDir, {recursive: true});
            await fs.writeFile(path.join(dataDir, 'films.json'), '{"old":1}');
            await fs.writeFile(path.join(dataDir, 'manifest.json'), JSON.stringify({format: 'kaeros-cetait-ici', version: 1, films: {debut: 'x', fin: 'y'}}));
            const ctx = build({
                'manifest.json': exportManifest({hits: {debut: '1980', fin: '1981'}, meteo: {debut: '1970', fin: '1971'}}),
                'cetait-ici/musique.json': {'1980-01-01': ['A', 'B']},
                'cetait-ici/meteo-angers.json': {'1970-01-01': [1, 2, 'x']},
            });

            const result = await ctx.useCase.execute('/e.zip');

            expect(result).toEqual({ok: true, imported: {hits: {debut: '1980', fin: '1981'}, meteo: {debut: '1970', fin: '1971'}}});
            expect(JSON.parse(await fs.readFile(path.join(dataDir, 'musique.json'), 'utf8'))).toEqual({'1980-01-01': ['A', 'B']});
            expect(await fs.readFile(path.join(dataDir, 'films.json'), 'utf8')).toBe('{"old":1}');
            expect(JSON.parse(await fs.readFile(path.join(dataDir, 'manifest.json'), 'utf8'))).toEqual({
                format: 'kaeros-cetait-ici', version: 1,
                films: {debut: 'x', fin: 'y'},
                musique: {debut: '1980', fin: '1981'},
                meteo: {debut: '1970', fin: '1971'},
            });
            expect((await fs.readdir(dataDir)).filter((n) => n.endsWith('.tmp'))).toEqual([]);
            expect(ctx.deps.historicalDayRepository.reset).toHaveBeenCalledTimes(1);
            expect(await exists(ctx.dirs[0])).toBe(false);
        });

        it('creates the data manifest when missing', async () => {
            const ctx = build({
                'manifest.json': exportManifest({evenements: {debut: 'a', fin: 'b'}}),
                'cetait-ici/evenements.json': {},
            });

            await ctx.useCase.execute('/e.zip');

            expect(JSON.parse(await fs.readFile(path.join(dataDir, 'manifest.json'), 'utf8'))).toEqual({
                format: 'kaeros-cetait-ici', version: 1, evenements: {debut: 'a', fin: 'b'},
            });
        });

        it('rejects a non-object cetait-ici file before copying anything', async () => {
            const ctx = build({'manifest.json': exportManifest({meteo: {}}), 'cetait-ici/meteo-angers.json': '[1]'});

            expect(await ctx.useCase.execute('/e.zip')).toEqual({ok: false, error: 'invalid'});
            expect(await exists(path.join(dataDir, 'meteo-angers.json'))).toBe(false);
        });

        it('upserts tracks by id, maps tags by name and counts missing and invalid entries', async () => {
            const existing = {id: 'old', name: 'Old', src: '/old.mp3', tags: ['zzz'], startOffsetMs: 0, kind: 'musique', createdAt: new Date('2020-01-01')};
            const ctx = build({
                'manifest.json': exportManifest({musiques: {count: 3}}),
                'tracks/tracks.json': [
                    {id: 'new', kind: 'bruitage', name: 'Boom', tags: ['Bruitage', 'boom'], startOffsetMs: 10, file: 'tracks/files/new.wav'},
                    {id: 'old', kind: 'musique', name: 'A — B', tags: ['Musique'], startOffsetMs: 0, artiste: 'A', titre: 'B', file: 'tracks/files/old.mp3'},
                    {id: 'gone', kind: 'musique', name: 'G', tags: ['Musique'], startOffsetMs: 0, file: 'tracks/files/gone.mp3'},
                    {id: 'bad', kind: 'musique', name: 'Bad', tags: 'nope', startOffsetMs: 0, file: 'tracks/files/bad.mp3'},
                    {id: '../evil', kind: 'musique', name: 'E', tags: ['Musique'], file: 'tracks/files/evil.mp3'},
                ],
                'tracks/files/new.wav': 'wav',
                'tracks/files/old.mp3': 'mp3',
                'tracks/files/bad.mp3': 'bad',
            }, {tracks: [existing], tags: [{id: 'tag-m', name: 'Musique', color: '#fff'}]});

            const result = await ctx.useCase.execute('/e.zip');

            expect(result).toEqual({ok: true, imported: {tracks: {created: 1, updated: 1, missing: 1, invalid: 2}}});
            const created = ctx.deps.trackRepository.create.mock.calls[0][0];
            expect(created).toMatchObject({id: 'new', kind: 'bruitage', src: path.join(tracksDir, 'new.wav'), startOffsetMs: 10});
            expect(created.tags).toHaveLength(1);
            const updated = ctx.deps.trackRepository.update.mock.calls[0][1];
            expect(updated).toMatchObject({id: 'old', name: 'A — B', src: path.join(tracksDir, 'old.mp3'), tags: [], artiste: 'A'});
            expect(updated.createdAt).toEqual(existing.createdAt);
            expect(await fs.readFile(path.join(tracksDir, 'new.wav'), 'utf8')).toBe('wav');
            expect(await fs.readFile(path.join(tracksDir, 'old.mp3'), 'utf8')).toBe('mp3');
            expect(ctx.tags.map((t) => t.name).sort()).toEqual(['Musique', 'boom'].sort());
            expect(ctx.deps.historicalDayRepository.reset).not.toHaveBeenCalled();
        });

        it('ignores the legacy Musique and Bruitage tag names whatever their case', async () => {
            const ctx = build({
                'manifest.json': exportManifest({musiques: {count: 1}}),
                'tracks/tracks.json': [
                    {id: 'a', kind: 'musique', name: 'A', tags: [' MUSIQUE ', 'bruitage', 'Jazz'], startOffsetMs: 0, file: 'tracks/files/a.mp3'},
                    {id: 'b', kind: 'bruitage', name: 'B', tags: ['Bruitage'], startOffsetMs: 0, file: 'tracks/files/b.wav'},
                    {id: 'c', kind: 'bruitage', name: 'C', tags: ['Bruitage', '  '], startOffsetMs: 0, file: 'tracks/files/c.wav'},
                ],
                'tracks/files/a.mp3': 'a',
                'tracks/files/b.wav': 'b',
                'tracks/files/c.wav': 'c',
            });

            const result = await ctx.useCase.execute('/e.zip');

            expect(result).toEqual({ok: true, imported: {tracks: {created: 2, updated: 0, missing: 0, invalid: 1}}});
            expect(ctx.tags.map((t) => t.name)).toEqual(['Jazz']);
            expect(ctx.tracks.find((t) => t.id === 'a').tags).toEqual([ctx.tags[0].id]);
            expect(ctx.tracks.find((t) => t.id === 'b').tags).toEqual([]);
        });

        it('imports each session directory in order', async () => {
            const ctx = build({
                'manifest.json': exportManifest({sessions: [{name: 'a', dir: 'sessions/1'}, {name: 'b', dir: 'sessions/2'}]}),
                'sessions/2/session.json': {},
                'sessions/10/session.json': {},
                'sessions/1/session.json': {},
            });

            const result = await ctx.useCase.execute('/e.zip');

            expect(result).toEqual({ok: true, imported: {sessions: 3}});
            const called = ctx.deps.importWorkflowUseCase.importFromDir.mock.calls.map(([dir]) => path.basename(dir));
            expect(called).toEqual(['1', '2', '10']);
        });

        it('stops on a session error before touching the other data', async () => {
            const ctx = build({
                'manifest.json': exportManifest({meteo: {}, sessions: [{name: 'a', dir: 'sessions/1'}]}),
                'cetait-ici/meteo-angers.json': {},
                'sessions/1/session.json': {},
            });
            ctx.deps.importWorkflowUseCase.importFromDir.mockResolvedValue({ok: false, error: 'step'});

            expect(await ctx.useCase.execute('/e.zip')).toEqual({ok: false, error: 'step'});
            expect(await exists(path.join(dataDir, 'meteo-angers.json'))).toBe(false);
            expect(await exists(ctx.dirs[0])).toBe(false);
        });
    });

    describe('themes', () => {
        const themeFiles = (entries, extra = {}) => ({
            'manifest.json': exportManifest({themes: {count: entries.length}}),
            'themes/themes.json': entries,
            ...extra,
        });

        it('creates themes with copied backgrounds before importing sessions', async () => {
            const order = [];
            const ctx = build(themeFiles(
                [{id: 'th1', name: ' Noel ', imageBackground: 'themes/files/th1-image.png', dubbingBackground: null}],
                {'themes/files/th1-image.png': 'img', 'sessions/1/session.json': {}}
            ));
            ctx.deps.importWorkflowUseCase.importFromDir.mockImplementation(async () => { order.push('session'); return {ok: true}; });
            ctx.deps.themeRepository.create.mockImplementation(async (t) => { order.push('theme'); ctx.themes.push(t); });

            const result = await ctx.useCase.execute('/t.zip');

            expect(result).toEqual({ok: true, imported: {themes: {created: 1, updated: 0, invalid: 0}, sessions: 1}});
            expect(order).toEqual(['theme', 'session']);
            expect(ctx.themes[0]).toMatchObject({id: 'th1', name: 'Noel', dubbingBackground: null});
            expect(ctx.themes[0].imageBackground).toBe(path.join(themesDir, 'th1-imageBackground.png'));
            expect(await fs.readFile(ctx.themes[0].imageBackground, 'utf8')).toBe('img');
        });

        it('updates an existing theme matched by id or by name and keeps its id and createdAt', async () => {
            const createdAt = new Date('2020-01-01');
            const ctx = build(themeFiles([
                {id: 'th1', name: 'Renamed', imageBackground: null, dubbingBackground: null},
                {id: 'other', name: ' NOEL2 ', imageBackground: null, dubbingBackground: null},
            ]), {themes: [
                {id: 'th1', name: 'Old', imageBackground: null, dubbingBackground: null, createdAt},
                {id: 'local', name: 'noel2', imageBackground: null, dubbingBackground: null, createdAt},
            ]});

            const result = await ctx.useCase.execute('/t.zip');

            expect(result.imported.themes).toEqual({created: 0, updated: 2, invalid: 0});
            expect(ctx.themes.map((t) => [t.id, t.name, t.createdAt])).toEqual([
                ['th1', 'Renamed', createdAt],
                ['local', 'NOEL2', createdAt],
            ]);
        });

        it('counts invalid entries and nulls backgrounds that escape the files directory or are missing', async () => {
            const ctx = build(themeFiles([
                'nope',
                {id: '../x', name: 'Bad id'},
                {id: 'a', name: '  '},
                {id: 'b', name: 'Escape', imageBackground: 'themes/files/../../manifest.json', dubbingBackground: 'themes/files/gone.png'},
            ]));

            const result = await ctx.useCase.execute('/t.zip');

            expect(result.imported.themes).toEqual({created: 1, updated: 0, invalid: 3});
            expect(ctx.themes).toHaveLength(1);
            expect(ctx.themes[0]).toMatchObject({id: 'b', imageBackground: null, dubbingBackground: null});
            expect(await exists(themesDir)).toBe(false);
        });

        it('rejects a themes file that is not an array', async () => {
            const ctx = build(themeFiles({}));

            expect(await ctx.useCase.execute('/t.zip')).toEqual({ok: false, error: 'invalid'});
        });

        it('omits themes from the result when the archive has none', async () => {
            const ctx = build({'manifest.json': exportManifest()});

            expect((await ctx.useCase.execute('/t.zip')).imported).toEqual({});
        });
    });

    describe('dated events', () => {
        const entry = (over = {}) => ({
            id: 'evt-1', titre: 'JO 2024', description: '', debut: '2024-07-26', heureDebut: '20:00', fin: '2024-08-11', heureFin: null,
            afficherDu: '2024-06-26', afficherAu: '2024-08-31', tags: ['Sport'], score: 9, ...over,
        });
        const datedFile = (evenements, over = {}) => ({'evenements-dates/evenements-dates.json': {version: 1, evenements, ...over}});
        const buildDated = (files, stored = [], merge = {created: 0}) => {
            let events = [...stored];
            const datedEventRepository = {getAll: () => events, saveAll: jest.fn((next) => { events = [...next]; })};
            const migrateHistoricalEventsUseCase = {merge: jest.fn(() => merge)};
            const ctx = build(files, {deps: {datedEventRepository, migrateHistoricalEventsUseCase}});
            return {...ctx, datedEventRepository, migrateHistoricalEventsUseCase, stored: () => events};
        };

        it('creates and updates by id, validates each entry and skips the invalid ones', async () => {
            const ctx = buildDated({
                'manifest.json': exportManifest({evenementsDates: {count: 5}}),
                ...datedFile([
                    entry(),
                    entry({id: 'evt-2', titre: 'Mise à jour'}),
                    entry({id: 'evt-3', debut: '2024-02-31'}),
                    entry({id: 'evt-4', heureDebut: '25:00'}),
                    entry({id: '../evil'}),
                    {titre: 'sans id', debut: '2024-01-01'},
                    'junk',
                ]),
            }, [entry({id: 'evt-2', titre: 'Ancien'}), entry({id: 'evt-9', titre: 'Intact'})]);

            const result = await ctx.useCase.execute('/e.zip');

            expect(result).toEqual({ok: true, imported: {evenementsDates: {created: 1, updated: 1}}});
            expect(ctx.stored().map((e) => [e.id, e.titre])).toEqual([['evt-2', 'Mise à jour'], ['evt-9', 'Intact'], ['evt-1', 'JO 2024']]);
            expect(ctx.migrateHistoricalEventsUseCase.merge).not.toHaveBeenCalled();
        });

        it('does not convert evenements and films from the same archive when it has dated events', async () => {
            const ctx = buildDated({
                'manifest.json': exportManifest({evenements: {debut: 'a', fin: 'b'}, evenementsDates: {count: 1}}),
                'cetait-ici/evenements.json': {},
                ...datedFile([entry()]),
            });

            const result = await ctx.useCase.execute('/e.zip');

            expect(result.imported.evenementsDates).toEqual({created: 1, updated: 0});
            expect(ctx.migrateHistoricalEventsUseCase.merge).not.toHaveBeenCalled();
        });

        it('merges the conversion of evenements or films when the archive has no dated events', async () => {
            const ctx = buildDated({
                'manifest.json': exportManifest({films: {debut: 'a', fin: 'b'}}),
                'cetait-ici/films.json': {},
            }, [], {created: 7});

            const result = await ctx.useCase.execute('/e.zip');

            expect(ctx.migrateHistoricalEventsUseCase.merge).toHaveBeenCalledTimes(1);
            expect(result.imported.evenementsDates).toEqual({created: 7, updated: 0});
        });

        it('does not merge when the archive has neither evenements, films nor dated events', async () => {
            const ctx = buildDated({
                'manifest.json': exportManifest({meteo: {debut: 'a', fin: 'b'}}),
                'cetait-ici/meteo-angers.json': {},
            });

            const result = await ctx.useCase.execute('/e.zip');

            expect(ctx.migrateHistoricalEventsUseCase.merge).not.toHaveBeenCalled();
            expect(result.imported.evenementsDates).toBeUndefined();
        });

        it('merges after a legacy archive and reports the created events', async () => {
            const ctx = buildDated({'manifest.json': {format: 'kaeros-cetait-ici', version: 1}}, [], {created: 3});
            ctx.deps.importHistoricalDataUseCase.execute.mockResolvedValue({ok: true, manifest: {evenements: {debut: 'c', fin: 'd'}}});

            const result = await ctx.useCase.execute('/legacy.zip');

            expect(result).toEqual({ok: true, imported: {evenements: {debut: 'c', fin: 'd'}, evenementsDates: {created: 3, updated: 0}}});
        });

        it('keeps the import successful when the conversion fails', async () => {
            const ctx = buildDated({'manifest.json': {format: 'kaeros-cetait-ici', version: 1}});
            ctx.migrateHistoricalEventsUseCase.merge.mockImplementation(() => {
                throw new Error('unreadable');
            });
            ctx.deps.importHistoricalDataUseCase.execute.mockResolvedValue({ok: true, manifest: {evenements: {debut: 'c', fin: 'd'}}});
            jest.spyOn(console, 'error').mockImplementation(() => {});

            const result = await ctx.useCase.execute('/legacy.zip');

            expect(result).toEqual({ok: true, imported: {evenements: {debut: 'c', fin: 'd'}}});
            console.error.mockRestore();
        });

        it('rejects a dated events file with the wrong shape', async () => {
            const ctx = buildDated({'manifest.json': exportManifest(), ...datedFile('nope')});
            expect(await ctx.useCase.execute('/e.zip')).toEqual({ok: false, error: 'invalid'});

            const wrongVersion = buildDated({'manifest.json': exportManifest(), ...datedFile([], {version: 2})});
            expect(await wrongVersion.useCase.execute('/e.zip')).toEqual({ok: false, error: 'invalid'});
        });

        it('fails without overwriting when the dated events store refuses the write', async () => {
            const ctx = buildDated({'manifest.json': exportManifest(), ...datedFile([entry()])});
            ctx.datedEventRepository.saveAll.mockImplementation(() => {
                throw new Error('unreadable');
            });
            expect(await ctx.useCase.execute('/e.zip')).toEqual({ok: false, error: 'generic'});
        });
    });
});
