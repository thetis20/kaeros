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

        expect(repository.findWeather('1970-01-02')).toEqual({tmin: -1.5, tmax: 4, resume: 'Nuageux'});
        expect(repository.findWeather('1970-01-03')).toEqual({tmin: null, tmax: null, resume: 'Inconnu'});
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

    it('treats missing files as empty data and warns once per file', () => {
        const repository = new JsonHistoricalDayRepository(path.join(os.tmpdir(), 'kaeros-no-such-dir'));

        expect(repository.findWeather('1970-01-02')).toBeNull();
        expect(repository.findWeather('1970-01-03')).toBeNull();
        expect(repository.findEvents('1970-01-02')).toEqual([]);
        expect(console.warn).toHaveBeenCalledTimes(2);
    });

    it('treats invalid JSON as empty data', () => {
        const repository = new JsonHistoricalDayRepository(fixtures);

        expect(repository.read('invalid.json')).toEqual({});
        expect(console.warn).toHaveBeenCalledTimes(1);
    });
});
