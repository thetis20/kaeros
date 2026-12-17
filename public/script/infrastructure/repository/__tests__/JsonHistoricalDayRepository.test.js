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

    it('finds the weekly number ones sorted by date', () => {
        expect(new JsonHistoricalDayRepository(fixtures).findNumerosUn()).toEqual([
            {date: '1969-12-27', artiste: 'Artiste A', titre: 'Titre A', trackId: null},
            {date: '1970-01-03', artiste: 'Artiste A', titre: 'Titre A', trackId: null},
            {date: '1970-01-10', artiste: 'Artiste B', titre: 'Titre B', trackId: null},
        ]);
    });

    it('reads the optional track link and ignores a missing or non-string one', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaeros-hist-'));
        fs.writeFileSync(path.join(dir, 'musique.json'), JSON.stringify({
            '2000-01-03': ['A', 'X', 'track-1'], '2000-01-10': ['A', 'X'], '2000-01-17': ['A', 'X', 42], '2000-01-24': ['A', 'X', null],
        }));

        expect(new JsonHistoricalDayRepository(dir).findNumerosUn().map((hit) => hit.trackId)).toEqual(['track-1', null, null, null]);
        fs.rmSync(dir, {recursive: true, force: true});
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

    it('deletes the key for null', () => {
        repository.writeEntry('meteo', '2000-01-01', [0, 1, 'A', null]);

        const manifest = repository.writeEntry('meteo', '2000-01-01', null);

        expect(read('meteo-angers.json')).toEqual({});
        expect(repository.findWeather('2000-01-01')).toBeNull();
        expect(manifest.meteo).toEqual({debut: null, fin: null, jours: 0});
    });

    it('writes hits into musique.json under the musique section and refreshes numbers one', () => {
        repository.findNumerosUn();
        const manifest = repository.writeEntry('hits', '2000-01-03', ['Artiste', 'Titre']);

        expect(read('musique.json')).toEqual({'2000-01-03': ['Artiste', 'Titre']});
        expect(manifest.musique).toEqual({debut: '2000-01-03', fin: '2000-01-03', semaines: 1});
        expect(repository.findNumerosUn()).toEqual([{date: '2000-01-03', artiste: 'Artiste', titre: 'Titre', trackId: null}]);
    });

    it('applies several changes in one write of the data file', () => {
        repository.writeEntries('hits', {'2000-01-03': ['A', 'X'], '2000-01-10': ['A', 'X'], '2000-01-17': ['A', 'X']});
        const write = jest.spyOn(fs, 'writeFileSync');

        const manifest = repository.writeEntries('hits', {'2000-01-17': null, '2000-01-10': ['B', 'Y'], '1999-12-27': ['C', 'Z']});

        expect(write.mock.calls.filter(([file]) => String(file).includes('musique.json'))).toHaveLength(1);
        expect(Object.entries(read('musique.json'))).toEqual([
            ['1999-12-27', ['C', 'Z']], ['2000-01-03', ['A', 'X']], ['2000-01-10', ['B', 'Y']],
        ]);
        expect(manifest.musique).toEqual({debut: '1999-12-27', fin: '2000-01-10', semaines: 3});
        expect(repository.findNumerosUn()).toHaveLength(3);
    });

    it.each(['nope', 'evenements', 'films'])('rejects the category %s', (category) => {
        expect(() => repository.writeEntry(category, '2000-01-01', [1])).toThrow('Unknown category');
    });

    it('findEntries gathers the weather and the hit of the week', () => {
        const fixtureRepository = new JsonHistoricalDayRepository(fixtures);

        expect(fixtureRepository.findEntries('1970-01-02')).toEqual({
            meteo: {tmin: -1.5, tmax: 4, resume: 'Nuageux', precipitations: null},
            hit: {date: '1969-12-27', artiste: 'Artiste A', titre: 'Titre A', trackId: null},
        });
        expect(fixtureRepository.findEntries('1970-01-12').hit).toEqual({date: '1970-01-10', artiste: 'Artiste B', titre: 'Titre B', trackId: null});
        expect(fixtureRepository.findEntries('1960-01-01').hit).toBeNull();
    });
});
