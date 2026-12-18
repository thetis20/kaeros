const path = require('path');
const CreateTrackUseCase = require('../CreateTrackUseCase');
const UpdateTrackUseCase = require('../UpdateTrackUseCase');
const DeleteTrackUseCase = require('../DeleteTrackUseCase');
const ImportTracksCsvUseCase = require('../ImportTracksCsvUseCase');

const fakeMediaFiles = () => ({adopt: jest.fn(async (file, folder, baseName) => `/managed/${folder}/${baseName}`)});
const fakeCleanup = () => ({execute: jest.fn().mockResolvedValue(undefined)});

describe('Track media adoption', () => {
    beforeEach(() => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('stores the adopted path when creating a track', async () => {
        const created = [];
        const mediaFiles = fakeMediaFiles();
        const useCase = new CreateTrackUseCase({create: async t => { created.push(t); }}, mediaFiles);

        const track = await useCase.execute({name: 'One', src: '/ext/one.mp3', tags: []});

        expect(mediaFiles.adopt).toHaveBeenCalledWith('/ext/one.mp3', 'tracks', track.id);
        expect(track.src).toBe(`/managed/tracks/${track.id}`);
        expect(created[0].src).toBe(track.src);
    });

    it('adopts the new file on update and cleans the previous one', async () => {
        const updated = [];
        const repository = {
            getAll: async () => [{id: 't1', src: '/managed/tracks/old'}],
            update: async (id, t) => { updated.push(t); },
        };
        const cleanup = fakeCleanup();
        const useCase = new UpdateTrackUseCase(repository, fakeMediaFiles(), cleanup);

        await useCase.execute('t1', {id: 't1', name: 'One', src: '/ext/new.mp3', tags: []});

        expect(updated[0].src).toBe('/managed/tracks/t1');
        expect(cleanup.execute).toHaveBeenCalledWith(['/managed/tracks/old']);
    });

    it('does not clean anything when the track file is unchanged', async () => {
        const repository = {
            getAll: async () => [{id: 't1', src: '/managed/tracks/t1'}],
            update: async () => {},
        };
        const cleanup = fakeCleanup();
        const useCase = new UpdateTrackUseCase(repository, {adopt: async file => file}, cleanup);

        await useCase.execute('t1', {id: 't1', name: 'One', src: '/managed/tracks/t1', tags: []});

        expect(cleanup.execute).not.toHaveBeenCalled();
    });

    it('cleans the track file after deleting the track', async () => {
        const calls = [];
        const repository = {
            getAll: async () => [{id: 't1', src: '/managed/tracks/t1'}],
            delete: async () => { calls.push('delete'); },
        };
        const cleanup = {execute: jest.fn(async () => { calls.push('cleanup'); })};
        const useCase = new DeleteTrackUseCase(repository, {execute: async () => {}}, cleanup);

        await useCase.execute('t1');

        expect(cleanup.execute).toHaveBeenCalledWith(['/managed/tracks/t1']);
        expect(calls).toEqual(['delete', 'cleanup']);
    });

    it('still deletes the track when the cleanup fails', async () => {
        const repository = {getAll: async () => [{id: 't1', src: '/x.mp3'}], delete: jest.fn(async () => {})};
        const cleanup = {execute: jest.fn().mockRejectedValue(new Error('EACCES'))};

        await expect(new DeleteTrackUseCase(repository, {execute: async () => {}}, cleanup).execute('t1')).resolves.toBeUndefined();
        expect(repository.delete).toHaveBeenCalledWith('t1');
    });

    describe('CSV import', () => {
        const CSV_PATH = path.resolve('/data/hits.csv');
        const HEADER = 'uuid,annee,artiste,titre,fichier_mp3';

        function setup(tracks, mediaFiles, cleanup, csvLines) {
            const fs = {
                readFileSync: () => [HEADER, ...csvLines].join('\n'),
                existsSync: () => true,
            };
            const repository = {
                tracks: [...tracks],
                getAll: async () => repository.tracks,
                create: async t => { repository.tracks.push(t); },
                update: async (id, t) => { repository.tracks = repository.tracks.map(x => x.id === id ? t : x); },
            };
            return {repository, useCase: new ImportTracksCsvUseCase(repository, fs, mediaFiles, cleanup)};
        }

        it('adopts each imported mp3 and cleans replaced files', async () => {
            const mediaFiles = fakeMediaFiles();
            const cleanup = fakeCleanup();
            const {repository, useCase} = setup(
                [{id: 'u2', name: 'A — B', src: '/old/u2.mp3', tags: [], kind: 'musique', artiste: 'A', titre: 'B'}],
                mediaFiles,
                cleanup,
                ['u1,1965,A,B,mp3/u1.mp3', 'u2,1966,A,B,mp3/u2.mp3'],
            );

            const result = await useCase.execute(CSV_PATH);

            expect(result).toMatchObject({created: 1, updated: 1});
            expect(mediaFiles.adopt).toHaveBeenCalledWith(path.resolve('/data/mp3/u1.mp3'), 'tracks', 'u1');
            expect(repository.tracks.map(t => t.src).sort()).toEqual(['/managed/tracks/u1', '/managed/tracks/u2']);
            expect(cleanup.execute).toHaveBeenCalledWith(['/old/u2.mp3']);
        });

        it('does not copy files of invalid rows', async () => {
            const mediaFiles = fakeMediaFiles();
            const {useCase} = setup([], mediaFiles, fakeCleanup(), [',1965,A,B,mp3/x.mp3']);

            const result = await useCase.execute(CSV_PATH);

            expect(result.invalid).toBe(1);
            expect(mediaFiles.adopt).not.toHaveBeenCalled();
        });
    });
});
