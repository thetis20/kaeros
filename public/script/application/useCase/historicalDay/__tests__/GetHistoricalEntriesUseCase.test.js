const GetHistoricalEntriesUseCase = require('../GetHistoricalEntriesUseCase.js');

describe('GetHistoricalEntriesUseCase', () => {
    let repository;
    let useCase;

    beforeEach(() => {
        repository = {findEntries: jest.fn().mockReturnValue({meteo: null, evenements: [], films: [], hit: null})};
        useCase = new GetHistoricalEntriesUseCase(repository, () => new Date(2026, 11, 10));
    });

    it('returns the date with the repository entries', () => {
        expect(useCase.execute('2020-05-10')).toEqual({date: '2020-05-10', meteo: null, evenements: [], films: [], hit: null});
        expect(repository.findEntries).toHaveBeenCalledWith('2020-05-10');
    });

    it.each(['2020-13-01', '2020-02-30', 'abc', undefined, 20200101])('rejects the invalid date %s', (date) => {
        expect(() => useCase.execute(date)).toThrow('Invalid date');
    });

    it.each(['1964-12-31', '2026-12-11'])('rejects the out of range date %s', (date) => {
        expect(() => useCase.execute(date)).toThrow('Date out of range');
    });

    it('accepts the bounds', () => {
        expect(() => useCase.execute('1965-01-01')).not.toThrow();
        expect(() => useCase.execute('2026-12-10')).not.toThrow();
    });
});
