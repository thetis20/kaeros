const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const ArchiverZipWriter = require('../ArchiverZipWriter.js');
const ExtractZipReader = require('../ExtractZipReader.js');
const ExportWorkflowUseCase = require('../../../application/useCase/workflow/ExportWorkflowUseCase.js');
const ImportWorkflowUseCase = require('../../../application/useCase/workflow/ImportWorkflowUseCase.js');
const ExportDataUseCase = require('../../../application/useCase/data/ExportDataUseCase.js');
const ImportDataUseCase = require('../../../application/useCase/data/ImportDataUseCase.js');
const CreateTagUseCase = require('../../../application/useCase/tag/CreateTagUseCase.js');
const CheckMediaFilesUseCase = require('../../../application/useCase/media/CheckMediaFilesUseCase.js');
const StepFactory = require('../../../application/entity/step/StepFactory.js');
const Audio = require('../../../application/entity/Audio.js');

describe('kaeros-export round trip with real zip adapters', () => {
    let base;

    beforeEach(async () => {
        base = await fs.mkdtemp(path.join(os.tmpdir(), 'kaeros-drt-'));
    });

    afterEach(async () => {
        await fs.rm(base, {recursive: true, force: true});
    });

    it('restores cetait-ici parts, tracks and sessions', async () => {
        const srcData = path.join(base, 'src-cetait-ici');
        await fs.mkdir(srcData);
        await fs.writeFile(path.join(srcData, 'meteo-angers.json'), '{"1970-01-01":[1,2,"x"]}');
        await fs.writeFile(path.join(srcData, 'musique.json'), '{"1980-01-01":["A","B","m1"],"1980-01-08":["A","B","m1"],"1980-01-15":["C","D"]}');
        await fs.writeFile(path.join(srcData, 'manifest.json'), JSON.stringify({
            format: 'kaeros-cetait-ici', version: 1,
            meteo: {debut: '1970-01-01', fin: '1970-01-02'},
            musique: {debut: '1980-01-01', fin: '1980-12-31'},
        }));

        const mp3 = path.join(base, 'song.mp3');
        const wav = path.join(base, 'boom.wav');
        const img = path.join(base, 'cover.png');
        await fs.writeFile(mp3, Buffer.from([1, 2, 3]));
        await fs.writeFile(wav, Buffer.from([9, 8, 7]));
        await fs.writeFile(img, Buffer.from([0, 255]));

        const srcTags = [{id: 'tm', name: 'Musique'}, {id: 'tb', name: 'Bruitage'}, {id: 'tj', name: 'Jazz'}];
        const srcTracks = [
            new Audio('m1', 'A — B', mp3, ['tm', 'tj'], 50, undefined, undefined, {kind: 'musique', artiste: 'A', titre: 'B', annee: 1999}),
            new Audio('b1', 'Boom', wav, ['tb'], 0, undefined, undefined, {kind: 'bruitage'}),
            new Audio('m2', 'Ghost', path.join(base, 'ghost.mp3'), ['tm'], 0, undefined, undefined, {kind: 'musique', artiste: 'G', titre: 'H'}),
        ];
        const steps = [StepFactory.fromData({id: 's1', type: 'image', name: 'Cover', src: img, scale: 60})];
        const exportWorkflow = new ExportWorkflowUseCase(
            {execute: async () => [{id: 'wf1', name: 'Show', color: '#abc'}]},
            {execute: async () => steps},
            new CheckMediaFilesUseCase(),
            new ArchiverZipWriter(),
            () => 'test'
        );
        const exporter = new ExportDataUseCase(
            exportWorkflow,
            {execute: async () => srcTracks},
            {execute: async () => srcTags},
            new ArchiverZipWriter(),
            srcData,
            () => 'test'
        );
        const zip = path.join(base, 'out.zip');

        const exported = await exporter.execute({items: ['meteo', 'hits', 'musiques', 'bruitages'], sessionIds: ['wf1']}, zip);
        expect(exported).toEqual({ok: true, path: zip, missingTracks: 1});

        const dstData = path.join(base, 'dst', 'cetait-ici');
        const dstTracks = path.join(base, 'dst', 'tracks');
        const tags = [];
        const tracks = [];
        const createdSteps = [];
        const reader = new ExtractZipReader();
        const importer = new ImportDataUseCase({
            zipReader: reader,
            importTracksCsvUseCase: {execute: jest.fn()},
            importHistoricalDataUseCase: {execute: jest.fn()},
            importWorkflowUseCase: new ImportWorkflowUseCase(
                reader,
                {execute: async () => {}},
                {execute: async (wid, step) => createdSteps.push(step)},
                {execute: async () => {}},
                (id) => path.join(base, 'dst', 'media', id)
            ),
            trackRepository: {getAll: async () => tracks, create: async (t) => { tracks.push(t); }, update: async () => {}},
            createTagUseCase: new CreateTagUseCase({getAll: async () => tags, create: async (t) => { tags.push(t); }}),
            historicalDayRepository: {reset: jest.fn()},
            dataDir: dstData,
            tracksDir: dstTracks,
        });

        const result = await importer.execute(zip);

        expect(result).toEqual({ok: true, imported: {
            sessions: 1,
            meteo: {debut: '1970-01-01', fin: '1970-01-02'},
            hits: {debut: '1980-01-01', fin: '1980-12-31'},
            tracks: {created: 2, updated: 0, missing: 0, invalid: 0},
        }});
        expect(await fs.readFile(path.join(dstData, 'meteo-angers.json'), 'utf8')).toBe('{"1970-01-01":[1,2,"x"]}');
        expect(JSON.parse(await fs.readFile(path.join(dstData, 'musique.json'), 'utf8'))).toEqual({
            '1980-01-01': ['A', 'B', 'm1'], '1980-01-08': ['A', 'B', 'm1'], '1980-01-15': ['C', 'D'],
        });
        expect(await fs.readdir(dstData)).not.toContain('evenements.json');
        expect(JSON.parse(await fs.readFile(path.join(dstData, 'manifest.json'), 'utf8'))).toMatchObject({
            meteo: {debut: '1970-01-01', fin: '1970-01-02'},
            musique: {debut: '1980-01-01', fin: '1980-12-31'},
        });
        expect(tracks.map((t) => t.id).sort()).toEqual(['b1', 'm1']);
        const song = tracks.find((t) => t.id === 'm1');
        expect(song).toMatchObject({name: 'A — B', kind: 'musique', startOffsetMs: 50, artiste: 'A', titre: 'B', annee: 1999});
        expect(song).not.toHaveProperty('datePremiereN1');
        expect(await fs.readFile(song.src)).toEqual(Buffer.from([1, 2, 3]));
        expect(tags.map((t) => t.name)).toEqual(['Jazz']);
        expect(song.tags).toEqual([tags[0].id]);
        expect(tracks.find((t) => t.id === 'b1').tags).toEqual([]);
        expect(createdSteps.map((s) => s.name)).toEqual(['Cover']);
        expect(await fs.readFile(createdSteps[0].src)).toEqual(Buffer.from([0, 255]));
    });

    it('round-trips a session theme with its backgrounds', async () => {
        const bg = path.join(base, 'noel.png');
        await fs.writeFile(bg, Buffer.from([4, 5, 6]));
        const theme = {id: 't1', name: 'Noel', imageBackground: bg, dubbingBackground: null};
        const exportWorkflow = new ExportWorkflowUseCase(
            {execute: async () => [{id: 'wf1', name: 'Show', color: '#abc', themeId: 't1'}]},
            {execute: async () => []},
            new CheckMediaFilesUseCase(),
            new ArchiverZipWriter(),
            () => 'test',
            {getById: async (id) => (id === 't1' ? theme : null)}
        );
        const zip = path.join(base, 'session.zip');
        expect(await exportWorkflow.execute('wf1', zip)).toEqual({ok: true, path: zip});

        const themes = [];
        const workflows = [];
        const importer = new ImportWorkflowUseCase(
            new ExtractZipReader(),
            {execute: async (w) => { workflows.push(w); }},
            {execute: async () => {}},
            {execute: async () => {}},
            (id) => path.join(base, 'dst', 'media', id),
            {getAll: async () => themes, create: async (t) => { themes.push(t); }, delete: async () => {}}
        );

        const result = await importer.execute(zip);

        expect(result.ok).toBe(true);
        expect(themes).toHaveLength(1);
        expect(themes[0]).toMatchObject({name: 'Noel', dubbingBackground: null});
        expect(await fs.readFile(themes[0].imageBackground)).toEqual(Buffer.from([4, 5, 6]));
        expect(workflows[0].themeId).toBe(themes[0].id);
    });

    it('round-trips themes together with a session using one into empty stores', async () => {
        const bg = path.join(base, 'noel.png');
        const dub = path.join(base, 'dub.jpg');
        await fs.writeFile(bg, Buffer.from([4, 5, 6]));
        await fs.writeFile(dub, Buffer.from([7, 8]));
        const srcThemes = [
            {id: 't1', name: 'Noel', imageBackground: bg, dubbingBackground: dub},
            {id: 't2', name: 'Sans fond', imageBackground: path.join(base, 'gone.png'), dubbingBackground: null},
        ];
        const exportWorkflow = new ExportWorkflowUseCase(
            {execute: async () => [{id: 'wf1', name: 'Show', color: '#abc', themeId: 't1'}]},
            {execute: async () => []},
            new CheckMediaFilesUseCase(),
            new ArchiverZipWriter(),
            () => 'test',
            {getById: async (id) => srcThemes.find((t) => t.id === id) || null}
        );
        const exporter = new ExportDataUseCase(
            exportWorkflow,
            {execute: async () => []},
            {execute: async () => []},
            new ArchiverZipWriter(),
            path.join(base, 'none'),
            () => 'test',
            {execute: async () => srcThemes}
        );
        const zip = path.join(base, 'themes.zip');

        expect(await exporter.execute({items: ['themes'], sessionIds: ['wf1']}, zip)).toEqual({ok: true, path: zip, missingTracks: 0});

        const themes = [];
        const workflows = [];
        const reader = new ExtractZipReader();
        const themeRepository = {
            getAll: async () => themes,
            create: async (t) => { themes.push(t); },
            update: async () => {},
            delete: async () => {},
        };
        const importer = new ImportDataUseCase({
            zipReader: reader,
            importTracksCsvUseCase: {execute: jest.fn()},
            importHistoricalDataUseCase: {execute: jest.fn()},
            importWorkflowUseCase: new ImportWorkflowUseCase(
                reader,
                {execute: async (w) => { workflows.push(w); }},
                {execute: async () => {}},
                {execute: async () => {}},
                (id) => path.join(base, 'dst', 'media', id),
                themeRepository
            ),
            trackRepository: {getAll: async () => [], create: async () => {}, update: async () => {}},
            createTagUseCase: new CreateTagUseCase({getAll: async () => [], create: async () => {}}),
            historicalDayRepository: {reset: jest.fn()},
            dataDir: path.join(base, 'dst', 'cetait-ici'),
            tracksDir: path.join(base, 'dst', 'tracks'),
            themeRepository,
            themesDir: path.join(base, 'dst', 'themes'),
        });

        const result = await importer.execute(zip);

        expect(result).toEqual({ok: true, imported: {themes: {created: 2, updated: 0, invalid: 0}, sessions: 1}});
        expect(themes).toHaveLength(2);
        const noel = themes.find((t) => t.name === 'Noel');
        expect(await fs.readFile(noel.imageBackground)).toEqual(Buffer.from([4, 5, 6]));
        expect(await fs.readFile(noel.dubbingBackground)).toEqual(Buffer.from([7, 8]));
        expect(themes.find((t) => t.name === 'Sans fond')).toMatchObject({imageBackground: null, dubbingBackground: null});
        expect(workflows[0].themeId).toBe(noel.id);
    });
});
