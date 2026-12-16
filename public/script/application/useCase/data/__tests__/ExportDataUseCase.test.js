const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const ExportDataUseCase = require('../ExportDataUseCase.js');

describe('ExportDataUseCase', () => {
    let base;
    let dataDir;

    beforeEach(async () => {
        base = await fs.mkdtemp(path.join(os.tmpdir(), 'kaeros-exp-'));
        dataDir = path.join(base, 'cetait-ici');
        await fs.mkdir(dataDir);
        await fs.writeFile(path.join(dataDir, 'meteo-angers.json'), '{}');
        await fs.writeFile(path.join(dataDir, 'musique.json'), '{}');
        await fs.writeFile(path.join(dataDir, 'manifest.json'), JSON.stringify({
            format: 'kaeros-cetait-ici', version: 1,
            meteo: {debut: '1970-01-01', fin: '1970-01-02'},
            musique: {debut: '1980-01-01', fin: '1981-01-01'},
        }));
    });

    afterEach(async () => {
        await fs.rm(base, {recursive: true, force: true});
    });

    const build = ({tracks = [], themes = [], datedEvents = [], build: buildSession = jest.fn(), write = jest.fn().mockResolvedValue(undefined)} = {}) => {
        const zipWriter = {write};
        const useCase = new ExportDataUseCase(
            {build: buildSession},
            {execute: async () => tracks},
            {execute: async () => [{id: 't1', name: 'Jingle'}, {id: 't2', name: 'Pop'}]},
            zipWriter,
            dataDir,
            () => '1.2.3',
            {execute: async () => themes},
            {getAll: () => datedEvents}
        );
        return {useCase, write, buildSession};
    };

    const manifestOf = (write) => JSON.parse(write.mock.calls[0][1].entries.find((e) => e.name === 'manifest.json').content);

    it('exports the selected cetait-ici parts with their manifest sections', async () => {
        const {useCase, write} = build();

        const result = await useCase.execute({items: ['meteo', 'hits', 'films']}, '/o.zip');

        expect(result).toEqual({ok: true, path: '/o.zip', missingTracks: 0});
        const [dest, {entries, files}] = write.mock.calls[0];
        expect(dest).toBe('/o.zip');
        expect(files.map((f) => f.name).sort()).toEqual(['cetait-ici/meteo-angers.json', 'cetait-ici/musique.json']);
        expect(entries.map((e) => e.name)).toEqual(['manifest.json']);
        expect(manifestOf(write)).toMatchObject({
            format: 'kaeros-export', version: 1, appVersion: '1.2.3',
            contents: {meteo: {debut: '1970-01-01', fin: '1970-01-02'}, hits: {debut: '1980-01-01', fin: '1981-01-01'}},
        });
        expect(manifestOf(write).contents.films).toBeUndefined();
    });

    it('exports the dated events with their count', async () => {
        const datedEvents = [{id: 'a', titre: 'JO'}, {id: 'b', titre: 'Bourse'}];
        const {useCase, write} = build({datedEvents});

        const result = await useCase.execute({items: ['evenementsDates']}, '/o.zip');

        expect(result.ok).toBe(true);
        const {entries} = write.mock.calls[0][1];
        const dated = entries.find((e) => e.name === 'evenements-dates/evenements-dates.json');
        expect(JSON.parse(dated.content)).toEqual({version: 1, evenements: datedEvents});
        expect(manifestOf(write).contents.evenementsDates).toEqual({count: 2});
    });

    it('exports nothing for dated events when there is none or they are not selected', async () => {
        expect(await build().useCase.execute({items: ['evenementsDates']}, '/o.zip')).toEqual({ok: false, error: 'empty'});
        expect(await build({datedEvents: [{id: 'a'}]}).useCase.execute({items: []}, '/o.zip')).toEqual({ok: false, error: 'empty'});
    });

    it('exports tracks by kind with tag names and skips missing files', async () => {
        const present = path.join(base, 'a.mp3');
        await fs.writeFile(present, 'x');
        const tracks = [
            {id: 'm1', kind: 'musique', name: 'A — B', src: present, tags: ['t2'], startOffsetMs: 5, artiste: 'A', titre: 'B', annee: 1999},
            {id: 'm2', kind: 'musique', name: 'gone', src: path.join(base, 'gone.mp3'), tags: ['t2'], startOffsetMs: 0},
            {id: 'b1', kind: 'bruitage', name: 'Boom', src: present, tags: ['t1'], startOffsetMs: 0},
        ];
        const {useCase, write} = build({tracks});

        const result = await useCase.execute({items: ['musiques']}, '/o.zip');

        expect(result).toEqual({ok: true, path: '/o.zip', missingTracks: 1});
        const {entries, files} = write.mock.calls[0][1];
        expect(files).toEqual([{source: present, name: 'tracks/files/m1.mp3'}]);
        expect(JSON.parse(entries.find((e) => e.name === 'tracks/tracks.json').content)).toEqual([
            {id: 'm1', kind: 'musique', name: 'A — B', tags: ['Pop'], startOffsetMs: 5, artiste: 'A', titre: 'B', annee: 1999, file: 'tracks/files/m1.mp3'},
        ]);
        expect(manifestOf(write).contents).toEqual({musiques: {count: 1}});
    });

    it('exports themes with their background files and nulls missing ones', async () => {
        const image = path.join(base, 'bg.png');
        await fs.writeFile(image, 'x');
        const themes = [
            {id: 'th1', name: 'Noel', imageBackground: image, dubbingBackground: path.join(base, 'gone.jpg')},
            {id: 'th2', name: 'Vide', imageBackground: null, dubbingBackground: null},
        ];
        const {useCase, write} = build({themes});

        expect(await useCase.execute({items: ['themes']}, '/o.zip')).toEqual({ok: true, path: '/o.zip', missingTracks: 0});

        const {entries, files} = write.mock.calls[0][1];
        expect(files).toEqual([{source: image, name: 'themes/files/th1-image.png'}]);
        expect(JSON.parse(entries.find((e) => e.name === 'themes/themes.json').content)).toEqual([
            {id: 'th1', name: 'Noel', imageBackground: 'themes/files/th1-image.png', dubbingBackground: null},
            {id: 'th2', name: 'Vide', imageBackground: null, dubbingBackground: null},
        ]);
        expect(manifestOf(write).contents).toEqual({themes: {count: 2}});
    });

    it('does not export themes when none are selected or none exist', async () => {
        const withThemes = build({themes: [{id: 'th1', name: 'Noel'}]});
        expect(await withThemes.useCase.execute({items: ['meteo']}, '/o.zip')).toMatchObject({ok: true});
        expect(manifestOf(withThemes.write).contents.themes).toBeUndefined();

        const empty = build();
        expect(await empty.useCase.execute({items: ['themes']}, '/o.zip')).toEqual({ok: false, error: 'empty'});
    });

    it('prefixes session entries and media', async () => {
        const buildSession = jest.fn(async (id) => ({
            ok: true,
            manifest: {format: 'kaeros-session', version: 1, workflow: {name: `S${id}`, color: '#000'}, steps: []},
            files: [{source: '/m.mp4', name: 'media/1-m.mp4'}],
        }));
        const {useCase, write} = build({build: buildSession});

        await useCase.execute({sessionIds: ['a', 'b']}, '/o.zip');

        const {entries, files} = write.mock.calls[0][1];
        expect(entries.map((e) => e.name)).toEqual(['manifest.json', 'sessions/1/session.json', 'sessions/2/session.json']);
        expect(files.map((f) => f.name)).toEqual(['sessions/1/media/1-m.mp4', 'sessions/2/media/1-m.mp4']);
        expect(manifestOf(write).contents.sessions).toEqual([{name: 'Sa', dir: 'sessions/1'}, {name: 'Sb', dir: 'sessions/2'}]);
    });

    it('aggregates session issues and writes nothing', async () => {
        const buildSession = jest.fn()
            .mockResolvedValueOnce({ok: false, issues: [{code: 'missing'}]})
            .mockResolvedValueOnce({ok: false, issues: [{code: 'unreadable'}]});
        const {useCase, write} = build({build: buildSession});

        expect(await useCase.execute({sessionIds: ['a', 'b']}, '/o.zip')).toEqual({ok: false, issues: [{code: 'missing'}, {code: 'unreadable'}]});
        expect(write).not.toHaveBeenCalled();
    });

    it('returns empty when nothing can be exported', async () => {
        const {useCase, write} = build();

        expect(await useCase.execute({items: ['films', 'musiques'], sessionIds: []}, '/o.zip')).toEqual({ok: false, error: 'empty'});
        expect(write).not.toHaveBeenCalled();
    });

    it('returns a write error when the zip writer fails', async () => {
        const {useCase} = build({write: jest.fn().mockRejectedValue(new Error('disk'))});

        expect(await useCase.execute({items: ['meteo']}, '/o.zip')).toEqual({ok: false, error: 'write'});
    });
});
