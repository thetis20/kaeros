const fs = require('fs');
const os = require('os');
const path = require('path');
const JsonHistoricalDayRepository = require('../JsonHistoricalDayRepository.js');

const fixtures = path.join(__dirname, 'fixtures');

describe('JsonHistoricalDayRepository', () => {
    beforeEach(() => {
        jest.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('finds weather for a date', () => {
        const repository = new JsonHistoricalDayRepository(fixtures);

        expect(repository.findWeather('1970-01-02')).toEqual({tmin: -1.5, tmax: 4, resume: 'Nuageux', precipitations: null});
        expect(repository.findWeather('1970-01-03')).toEqual({tmin: null, tmax: null, resume: 'Inconnu', precipitations: null});
    });

    it('reads the precipitations when the file has them', () => {
        expect(new JsonHistoricalDayRepository(fixtures).findWeather('1970-01-04'))
            .toEqual({tmin: 2, tmax: 7.5, resume: 'Pluie', precipitations: 12.4});
    });

    it('returns null weather for an unknown date', () => {
        expect(new JsonHistoricalDayRepository(fixtures).findWeather('2000-01-01')).toBeNull();
    });

    it('finds events as score/texte objects in file order', () => {
        const repository = new JsonHistoricalDayRepository(fixtures);

        expect(repository.findEvents('1970-01-02')).toEqual([
            {score: 9, texte: 'Premier'},
            {score: 3, texte: 'Second'},
        ]);
        expect(repository.findEvents('2000-01-01')).toEqual([]);
    });

    it('finds films as score/titre/realisateurs objects', () => {
        const repository = new JsonHistoricalDayRepository(fixtures);

        expect(repository.findFilms('1970-01-02')).toEqual([
            {score: 8, titre: 'Premier film', realisateurs: 'Jean Dupont, Anne Martin'},
            {score: 4, titre: 'Second film', realisateurs: ''},
        ]);
        expect(repository.findFilms('2000-01-01')).toEqual([]);
    });

    it('returns no films when films.json is absent, without warning', () => {
        const repository = new JsonHistoricalDayRepository(path.join(os.tmpdir(), 'kaeros-no-such-dir'));

        expect(repository.findFilms('1970-01-02')).toEqual([]);
        expect(console.warn).not.toHaveBeenCalled();
    });

    it('finds the weekly number ones sorted by date', () => {
        expect(new JsonHistoricalDayRepository(fixtures).findNumerosUn()).toEqual([
            {date: '1969-12-27', artiste: 'Artiste A', titre: 'Titre A'},
            {date: '1970-01-03', artiste: 'Artiste A', titre: 'Titre A'},
            {date: '1970-01-10', artiste: 'Artiste B', titre: 'Titre B'},
        ]);
    });

    it('returns no number ones when musique.json is absent, without warning', () => {
        const repository = new JsonHistoricalDayRepository(path.join(os.tmpdir(), 'kaeros-no-such-dir'));

        expect(repository.findNumerosUn()).toEqual([]);
        expect(console.warn).not.toHaveBeenCalled();
    });

    it('treats missing files as empty data without warning', () => {
        const repository = new JsonHistoricalDayRepository(path.join(os.tmpdir(), 'kaeros-no-such-dir'));

        expect(repository.findWeather('1970-01-02')).toBeNull();
        expect(repository.findWeather('1970-01-03')).toBeNull();
        expect(repository.findEvents('1970-01-02')).toEqual([]);
        expect(console.warn).not.toHaveBeenCalled();
    });

    it('treats invalid JSON as empty data', () => {
        const repository = new JsonHistoricalDayRepository(fixtures);

        expect(repository.read('invalid.json')).toEqual({});
        expect(console.warn).toHaveBeenCalledTimes(1);
    });

    it('reads the manifest without caching it', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaeros-repo-'));
        try {
            const repository = new JsonHistoricalDayRepository(dir);
            expect(repository.readManifest()).toBeNull();

            fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({format: 'kaeros-cetait-ici', version: 1}));
            expect(repository.readManifest()).toEqual({format: 'kaeros-cetait-ici', version: 1});

            fs.writeFileSync(path.join(dir, 'manifest.json'), 'nope');
            expect(repository.readManifest()).toBeNull();
        } finally {
            fs.rmSync(dir, {recursive: true, force: true});
        }
    });

    it('reset clears the cache so new data is read', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaeros-repo-'));
        try {
            const repository = new JsonHistoricalDayRepository(dir);
            expect(repository.findWeather('2000-01-01')).toBeNull();

            fs.writeFileSync(path.join(dir, 'meteo-angers.json'), JSON.stringify({'2000-01-01': [1, 2, 'Beau']}));
            expect(repository.findWeather('2000-01-01')).toBeNull();

            repository.reset();
            expect(repository.findWeather('2000-01-01')).toEqual({tmin: 1, tmax: 2, resume: 'Beau', precipitations: null});
        } finally {
            fs.rmSync(dir, {recursive: true, force: true});
        }
    });
});

describe('JsonHistoricalDayRepository writes', () => {
    let dir;
    let repository;

    const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));

    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaeros-hist-'));
        repository = new JsonHistoricalDayRepository(dir);
    });

    afterEach(() => {
        fs.rmSync(dir, {recursive: true, force: true});
    });

    it('creates the manifest and the file for a first meteo entry', () => {
        const manifest = repository.writeEntry('meteo', '2000-05-01', [1, 9, 'Pluie', 2.5]);

        expect(read('meteo-angers.json')).toEqual({'2000-05-01': [1, 9, 'Pluie', 2.5]});
        expect(manifest).toEqual({
            format: 'kaeros-cetait-ici',
            version: 1,
            meteo: {debut: '2000-05-01', fin: '2000-05-01', jours: 1},
        });
        expect(read('manifest.json')).toEqual(manifest);
        expect(fs.readdirSync(dir).filter((name) => name.endsWith('.tmp'))).toEqual([]);
    });

    it('updates the cache so the entry is readable at once', () => {
        repository.findWeather('2000-05-01');
        repository.writeEntry('meteo', '2000-05-01', [1, 9, 'Pluie', null]);

        expect(repository.findWeather('2000-05-01')).toEqual({tmin: 1, tmax: 9, resume: 'Pluie', precipitations: null});
    });

    it('recomputes the range and counters and keeps other manifest fields', () => {
        fs.writeFileSync(path.join(dir, 'meteo-angers.json'), JSON.stringify({'2000-01-02': [0, 1, 'A', null]}));
        fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({
            format: 'kaeros-cetait-ici', version: 1, generatedAt: 'x', meteo: {ville: 'Angers', debut: '2000-01-02', fin: '2000-01-02', jours: 1},
        }));

        const manifest = repository.writeEntry('meteo', '2000-03-04', [0, 1, 'B', null]);

        expect(manifest.generatedAt).toBe('x');
        expect(manifest.meteo).toEqual({ville: 'Angers', debut: '2000-01-02', fin: '2000-03-04', jours: 2});
    });

    it('deletes the key for null and for an empty list', () => {
        repository.writeEntry('evenements', '2000-01-01', [[5, 'A']]);
        repository.writeEntry('evenements', '2000-01-02', [[5, 'B']]);

        repository.writeEntry('evenements', '2000-01-01', []);
        const manifest = repository.writeEntry('evenements', '2000-01-02', null);

        expect(read('evenements.json')).toEqual({});
        expect(repository.findEvents('2000-01-01')).toEqual([]);
        expect(manifest.evenements).toEqual({debut: null, fin: null, jours: 0});
    });

    it('counts every film in the films section', () => {
        repository.writeEntry('films', '2000-01-01', [[9, 'A', 'X'], [8, 'B', '']]);
        const manifest = repository.writeEntry('films', '2000-01-02', [[7, 'C', 'Y']]);

        expect(manifest.films).toEqual({debut: '2000-01-01', fin: '2000-01-02', jours: 2, films: 3});
    });

    it('writes hits into musique.json under the musique section and refreshes numbers one', () => {
        repository.findNumerosUn();
        const manifest = repository.writeEntry('hits', '2000-01-03', ['Artiste', 'Titre']);

        expect(read('musique.json')).toEqual({'2000-01-03': ['Artiste', 'Titre']});
        expect(manifest.musique).toEqual({debut: '2000-01-03', fin: '2000-01-03', semaines: 1});
        expect(repository.findNumerosUn()).toEqual([{date: '2000-01-03', artiste: 'Artiste', titre: 'Titre'}]);
    });

    it('rejects an unknown category', () => {
        expect(() => repository.writeEntry('nope', '2000-01-01', [1])).toThrow('Unknown category');
    });

    it('findEntries gathers the day entries and the hit of the week', () => {
        const fixtureRepository = new JsonHistoricalDayRepository(fixtures);

        expect(fixtureRepository.findEntries('1970-01-02')).toEqual({
            meteo: {tmin: -1.5, tmax: 4, resume: 'Nuageux', precipitations: null},
            evenements: [{score: 9, texte: 'Premier'}, {score: 3, texte: 'Second'}],
            films: expect.any(Array),
            hit: {date: '1969-12-27', artiste: 'Artiste A', titre: 'Titre A'},
        });
        expect(fixtureRepository.findEntries('1970-01-12').hit).toEqual({date: '1970-01-10', artiste: 'Artiste B', titre: 'Titre B'});
        expect(fixtureRepository.findEntries('1960-01-01').hit).toBeNull();
    });
});
