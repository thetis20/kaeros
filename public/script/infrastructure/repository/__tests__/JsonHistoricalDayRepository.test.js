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
