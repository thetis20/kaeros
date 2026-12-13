const path = require('path');
const ImportTracksCsvUseCase = require('../ImportTracksCsvUseCase');

const HEADER = 'uuid,annee,artiste,titre,date_premiere_n1,semaines_n1,source_url,fichier_mp3';
const CSV_PATH = path.resolve('/data/hits.csv');

function setup({files = {}, tracks = [], tags = []} = {}) {
    const fs = {
        readFileSync: jest.fn(() => {
            if (files[CSV_PATH] === undefined) throw new Error('ENOENT');
            return files[CSV_PATH];
        }),
        existsSync: jest.fn(p => p in files || p.endsWith('.mp3')),
    };
    const trackRepository = {
        tracks: [...tracks],
        getAll: async () => trackRepository.tracks,
        create: async t => { trackRepository.tracks.push(t); },
        update: async (id, t) => { trackRepository.tracks = trackRepository.tracks.map(x => x.id === id ? t : x); },
    };
    const tagRepository = {
        tags: [...tags],
        getAll: async () => tagRepository.tags,
        create: async t => { tagRepository.tags.push(t); },
    };
    return {fs, trackRepository, tagRepository, useCase: new ImportTracksCsvUseCase(trackRepository, tagRepository, fs)};
}

const csv = (...lines) => [HEADER, ...lines].join('\n');

describe('ImportTracksCsvUseCase', () => {
    it('creates tracks with the Musique tag and parses quoted fields', async () => {
        const {useCase, trackRepository} = setup({
            tags: [{id: 'mus', name: 'Musique'}],
            files: {[CSV_PATH]: csv('u1,1965,"Artist, The","Say ""hi""",1965-08-07,14,http://x,mp3/u1.mp3')},
        });

        const result = await useCase.execute(CSV_PATH);

        expect(result).toEqual({ok: true, created: 1, updated: 0, missing: 0, invalid: 0});
        expect(trackRepository.tracks[0]).toMatchObject({
            id: 'u1',
            name: 'Artist, The — Say "hi"',
            src: path.resolve('/data/mp3/u1.mp3'),
            tags: ['mus'],
            kind: 'musique',
            artiste: 'Artist, The',
            titre: 'Say "hi"',
            annee: 1965,
            datePremiereN1: '1965-08-07',
            semainesN1: 14,
            startOffsetMs: 0,
        });
    });

    it('creates the Musique tag when absent', async () => {
        const {useCase, tagRepository, trackRepository} = setup({
            files: {[CSV_PATH]: csv('u1,1965,A,B,1965-08-07,1,,mp3/u1.mp3')},
        });

        await useCase.execute(CSV_PATH);

        expect(tagRepository.tags).toHaveLength(1);
        expect(tagRepository.tags[0].name).toBe('Musique');
        expect(trackRepository.tracks[0].tags).toEqual([tagRepository.tags[0].id]);
    });

    it('handles CRLF, BOM and a trailing empty line', async () => {
        const {useCase} = setup({
            tags: [{id: 'mus', name: 'Musique'}],
            files: {[CSV_PATH]: '﻿' + HEADER + '\r\nu1,1965,A,B,1965-08-07,1,,mp3/u1.mp3\r\nu2,1966,C,D,1966-01-01,2,,mp3/u2.mp3\r\n\r\n'},
        });

        expect(await useCase.execute(CSV_PATH)).toEqual({ok: true, created: 2, updated: 0, missing: 0, invalid: 0});
    });

    it('updates an existing track keeping tags, startOffsetMs and createdAt', async () => {
        const createdAt = new Date('2020-01-01');
        const {useCase, trackRepository} = setup({
            tracks: [{id: 'u1', name: 'old', src: '/old.mp3', tags: ['custom'], startOffsetMs: 500, createdAt, updatedAt: createdAt, kind: 'bruitage'}],
            files: {[CSV_PATH]: csv('u1,1965,A,B,1965-08-07,3,,mp3/u1.mp3')},
        });

        const result = await useCase.execute(CSV_PATH);

        expect(result).toEqual({ok: true, created: 0, updated: 1, missing: 0, invalid: 0});
        expect(trackRepository.tracks).toHaveLength(1);
        expect(trackRepository.tracks[0]).toMatchObject({
            tags: ['custom'], startOffsetMs: 500, createdAt, kind: 'musique', name: 'A — B', artiste: 'A', semainesN1: 3,
        });
        expect(trackRepository.tracks[0].updatedAt.getTime()).toBeGreaterThan(createdAt.getTime());
    });

    it('counts rows whose mp3 is missing', async () => {
        const {useCase, trackRepository, fs} = setup({
            tags: [{id: 'mus', name: 'Musique'}],
            files: {[CSV_PATH]: csv('u1,1965,A,B,1965-08-07,1,,mp3/u1.mp3')},
        });
        fs.existsSync.mockReturnValue(false);

        expect(await useCase.execute(CSV_PATH)).toEqual({ok: true, created: 0, updated: 0, missing: 1, invalid: 0});
        expect(trackRepository.tracks).toEqual([]);
    });

    it('rejects a header without required columns', async () => {
        const {useCase} = setup({files: {[CSV_PATH]: 'uuid,artiste\nu1,A'}});

        expect(await useCase.execute(CSV_PATH)).toEqual({ok: false, error: 'invalid-header'});
    });

    it('reports an unreadable file', async () => {
        const {useCase} = setup();

        expect(await useCase.execute(CSV_PATH)).toEqual({ok: false, error: 'unreadable'});
    });

    it('skips and counts invalid rows', async () => {
        const {useCase, trackRepository} = setup({
            tags: [{id: 'mus', name: 'Musique'}],
            files: {[CSV_PATH]: csv(
                'u1,1500,A,B,1965-08-07,1,,mp3/u1.mp3',
                'u2,1965,A,B,bad-date,1,,mp3/u2.mp3',
                'u3,1965,A,B,1965-08-07,1,,mp3/u3.mp3',
            )},
        });

        expect(await useCase.execute(CSV_PATH)).toEqual({ok: true, created: 1, updated: 0, missing: 0, invalid: 2});
        expect(trackRepository.tracks.map(t => t.id)).toEqual(['u3']);
    });
});
