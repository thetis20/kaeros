const fs = require('fs');
const os = require('os');
const path = require('path');
const MigrateHistoricalEventsUseCase = require('../MigrateHistoricalEventsUseCase.js');
const JsonDatedEventRepository = require('../../../../infrastructure/repository/JsonDatedEventRepository.js');

describe('MigrateHistoricalEventsUseCase', () => {
    let dir;
    let repository;
    let useCase;

    const write = (name, value) => fs.writeFileSync(path.join(dir, name), typeof value === 'string' ? value : JSON.stringify(value));
    const read = (name) => fs.readFileSync(path.join(dir, name), 'utf8');

    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaeros-migr-'));
        repository = new JsonDatedEventRepository(dir);
        useCase = new MigrateHistoricalEventsUseCase(repository, dir);
        jest.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
        fs.rmSync(dir, {recursive: true, force: true});
        jest.restoreAllMocks();
    });

    const seed = () => {
        write('evenements.json', {
            '1991-12-01': [[5.5, 'Mort de Serge Gainsbourg, chanteur.'], [3, 'Élections législatives en Pologne.'], [3, 'Élections législatives en Pologne.']],
            '2000-02-29': [[1, 'Un événement sans mot-clé reconnu.']],
        });
        write('films.json', {'1991-12-01': [[4.5, 'Le Silence des agneaux', 'Jonathan Demme']]});
    };

    it('converts events and films with windows, tags and deterministic ids, collapsing exact duplicates', () => {
        seed();
        expect(useCase.execute()).toEqual({migrated: true, created: 4});
        const events = repository.getAll();
        expect(events).toHaveLength(4);

        const gainsbourg = events.find((e) => e.titre.startsWith('Mort de'));
        expect(gainsbourg).toMatchObject({
            id: expect.stringMatching(/^evt-[0-9a-f]{20}$/), description: '', debut: '1991-12-01', heureDebut: null, fin: null, heureFin: null,
            afficherDu: '1991-12-01', afficherAu: '1991-12-04', tags: ['Musique', 'Décès'], score: 5.5,
        });
        expect(events.find((e) => e.titre.startsWith('Un événement'))).toMatchObject({debut: '2000-02-29', afficherAu: '2000-03-03', tags: []});
        expect(events.find((e) => e.titre === 'Le Silence des agneaux')).toMatchObject({
            id: expect.stringMatching(/^film-[0-9a-f]{20}$/), description: 'Jonathan Demme', tags: ['Cinéma'], afficherDu: '1991-12-01', afficherAu: '1991-12-07', score: 4.5,
        });
    });

    it('is a no-op the second time, even after the user edited the dated events', () => {
        seed();
        useCase.execute();
        repository.saveAll(repository.getAll().filter((e) => !e.titre.startsWith('Mort de')));
        const before = read('evenements-dates.json');
        expect(useCase.execute()).toEqual({migrated: false, created: 0});
        expect(read('evenements-dates.json')).toBe(before);
    });

    it('never modifies the source files', () => {
        seed();
        const sources = [read('evenements.json'), read('films.json')];
        useCase.execute();
        useCase.merge();
        expect([read('evenements.json'), read('films.json')]).toEqual(sources);
    });

    it('does nothing without a source', () => {
        expect(useCase.execute()).toEqual({migrated: false, created: 0});
        expect(fs.existsSync(path.join(dir, 'evenements-dates.json'))).toBe(false);
    });

    it('works with a single source', () => {
        write('films.json', {'1991-12-01': [[4.5, 'Le Silence des agneaux', 'Jonathan Demme']]});
        expect(useCase.execute().created).toBe(1);
    });

    it('does not convert when the dated file exists but is unreadable, and leaves it alone', () => {
        seed();
        write('evenements-dates.json', '{nope');
        expect(useCase.execute()).toEqual({migrated: false, created: 0});
        expect(() => useCase.merge()).toThrow('unreadable');
        expect(read('evenements-dates.json')).toBe('{nope');
    });

    it('throws without writing when a source cannot be parsed', () => {
        write('evenements.json', '{nope');
        expect(() => useCase.execute()).toThrow();
        expect(fs.existsSync(path.join(dir, 'evenements-dates.json'))).toBe(false);
    });

    it('skips malformed entries and impossible dates', () => {
        write('evenements.json', {'1991-02-31': [[1, 'Date impossible']], '1991-12-01': [null, [1], [1, ''], [2, 'Valide']], 'x': 3});
        expect(useCase.execute().created).toBe(1);
    });

    describe('merge', () => {
        it('adds only the ids that are missing and keeps edits', () => {
            seed();
            useCase.execute();
            const edited = repository.getAll().map((e) => (e.titre.startsWith('Élections') ? {...e, titre: 'Élections corrigées', id: e.id} : e));
            repository.saveAll(edited.filter((e) => !e.titre.startsWith('Le Silence')));
            expect(useCase.merge()).toEqual({created: 1});
            const events = repository.getAll();
            expect(events).toHaveLength(4);
            expect(events.find((e) => e.titre === 'Élections corrigées')).toBeDefined();
            expect(events.find((e) => e.titre === 'Le Silence des agneaux')).toBeDefined();
            expect(useCase.merge()).toEqual({created: 0});
        });

        it('creates the file when it does not exist yet', () => {
            seed();
            expect(useCase.merge()).toEqual({created: 4});
        });
    });
});
